import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import AISession from '@/lib/models/AISession';
import User from '@/lib/models/User';
import Ticket from '@/lib/models/Ticket';
import { auth } from '@/lib/auth';
import { getAdminFromRequest } from '@/lib/adminAuth';
import { processAIChat } from '@/lib/ai';
import { ensureSeeded } from '@/lib/seed';

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildFullMatchRegex(rawQuery: string): RegExp {
  const qClean = rawQuery.trim().replace(/\s+/g, ' ');
  const escaped = escapeRegex(qClean).replace(/\s+/g, '\\s+');
  const startsWord = /^[a-zA-Z0-9]/.test(qClean);
  const endsWord = /[a-zA-Z0-9]$/.test(qClean);
  const pattern = `${startsWord ? '(?:^|[^a-zA-Z0-9])' : ''}${escaped}${endsWord ? '(?=$|[^a-zA-Z0-9])' : ''}`;
  return new RegExp(pattern, 'i');
}

export async function GET(request: NextRequest) {
  try {
    const admin = await getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    await connectDB();
    await ensureSeeded();

    const searchParams = request.nextUrl.searchParams;
    const page = Math.max(1, Number.parseInt(searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(500, Math.max(1, Number.parseInt(searchParams.get('limit') || '20', 10) || 20));
    const intentFilter = (searchParams.get('intent') || 'all').trim();
    const statusFilter = (searchParams.get('status') || 'all').trim();
    const rawQuery = (searchParams.get('q') || '').trim();

    const andConditions: Record<string, unknown>[] = [];

    if (intentFilter && intentFilter !== 'all') {
      if (intentFilter === 'general_inquiry') {
        andConditions.push({
          $or: [
            { primaryIntent: 'general_inquiry' },
            { primaryIntent: { $exists: false } },
            { primaryIntent: null },
            { primaryIntent: '' },
          ],
        });
      } else {
        andConditions.push({ primaryIntent: intentFilter });
      }
    }

    if (statusFilter === 'resolved') {
      andConditions.push({ resolved: true });
    } else if (statusFilter === 'escalated') {
      andConditions.push({ escalated: true });
    } else if (statusFilter === 'active') {
      andConditions.push({ escalated: { $ne: true }, resolved: { $ne: true } });
    } else if (statusFilter === 'rated') {
      andConditions.push({ satisfactionRating: { $exists: true, $gt: 0 } });
    }

    if (rawQuery) {
      const fullRe = buildFullMatchRegex(rawQuery);
      const qUnderscore = rawQuery.trim().replace(/\s+/g, '_');
      const intentUnderscoreRe = new RegExp(`^${escapeRegex(qUnderscore)}$`, 'i');

      const [matchedUsers, matchedTickets] = await Promise.all([
        User.find({ $or: [{ name: fullRe }, { email: fullRe }] })
          .select('_id')
          .lean(),
        Ticket.find({ ticketNumber: fullRe }).select('_id').lean(),
      ]);

      const searchOr: Record<string, unknown>[] = [
        { sessionId: fullRe },
        { guestEmail: fullRe },
        { orderNumberContext: fullRe },
        { primaryIntent: fullRe },
        { primaryIntent: intentUnderscoreRe },
        { 'messages.content': fullRe },
        { 'messages.actionsTaken': fullRe },
      ];

      if (matchedUsers.length > 0) {
        searchOr.push({ user: { $in: matchedUsers.map((u) => u._id) } });
      }
      if (matchedTickets.length > 0) {
        searchOr.push({ relatedTicket: { $in: matchedTickets.map((t) => t._id) } });
      }

      andConditions.push({ $or: searchOr });
    }

    const mongoFilter =
      andConditions.length === 0
        ? {}
        : andConditions.length === 1
          ? andConditions[0]
          : { $and: andConditions };

    const skip = (page - 1) * limit;

    const [
      sessions,
      totalMatching,
      totalConversations,
      resolvedConversations,
      escalatedConversations,
      ratingAgg,
      intentAgg,
    ] = await Promise.all([
      AISession.find(mongoFilter)
        .select('-messages.sources -messages.actionsTaken -__v')
        .populate('user', 'name email')
        .populate('relatedTicket', 'ticketNumber status')
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      AISession.countDocuments(mongoFilter),
      AISession.countDocuments(),
      AISession.countDocuments({ resolved: true }),
      AISession.countDocuments({ escalated: true }),
      AISession.aggregate([
        { $match: { satisfactionRating: { $exists: true, $gt: 0 } } },
        { $group: { _id: null, avg: { $avg: '$satisfactionRating' }, count: { $sum: 1 } } },
      ]),
      AISession.aggregate([
        { $group: { _id: '$primaryIntent', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
    ]);

    const avgSatisfaction = ratingAgg[0]?.avg ? Number(ratingAgg[0].avg.toFixed(1)) : 4.8;
    const resolutionRate = totalConversations > 0 ? Number(((resolvedConversations / totalConversations) * 100).toFixed(1)) : 0;

    return NextResponse.json({
      success: true,
      data: {
        sessions,
        pagination: {
          page,
          limit,
          totalMatching,
          totalPages: Math.max(1, Math.ceil(totalMatching / limit)),
          hasMore: skip + sessions.length < totalMatching,
        },
        stats: {
          totalConversations,
          resolvedConversations,
          escalatedConversations,
          resolutionRate,
          avgSatisfaction,
          intentBreakdown: intentAgg.map((i) => ({ intent: i._id || 'general_inquiry', count: i.count })),
        },
      },
    });
  } catch (error) {
    console.error('GET /api/ai/chat error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch AI analytics' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const [, session, body] = await Promise.all([connectDB(), auth(), request.json()]);
    const {
      message,
      sessionId: incomingSessionId,
      orderNumberContext,
      tabAuthenticated,
      currentProductSlug,
    } = body;

    if (!message || typeof message !== 'string') {
      return NextResponse.json({ success: false, error: 'Message is required' }, { status: 400 });
    }

    const allowSessionUser = tabAuthenticated !== false;
    const effectiveUserId = allowSessionUser ? session?.user?.id : undefined;
    const effectiveSessionEmail = allowSessionUser ? session?.user?.email : undefined;
    const effectiveSessionName = allowSessionUser ? session?.user?.name : undefined;

    const sessionId = incomingSessionId || `chat_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    let aiSession = await AISession.findOne({ sessionId });
    if (aiSession) {
      if (aiSession.user && (!effectiveUserId || String(aiSession.user) !== String(effectiveUserId))) {
        return NextResponse.json(
          { success: false, error: 'Unauthorized access to conversation session' },
          { status: 403 }
        );
      }
      if (!aiSession.user && effectiveUserId) {
        if (
          !aiSession.guestEmail ||
          !effectiveSessionEmail ||
          aiSession.guestEmail.toLowerCase() === effectiveSessionEmail.toLowerCase()
        ) {
          aiSession.user = effectiveUserId as unknown as typeof aiSession.user;
          if (effectiveSessionEmail) aiSession.guestEmail = effectiveSessionEmail;
        } else {
          return NextResponse.json(
            { success: false, error: 'Unauthorized access to conversation session' },
            { status: 403 }
          );
        }
      }
    } else {
      aiSession = await AISession.create({
        sessionId,
        user: effectiveUserId || undefined,
        guestEmail: effectiveSessionEmail || undefined,
        messages: [],
        orderNumberContext,
      });
    }

    const history = aiSession.messages.slice(-8).map((m) => ({
      role: m.role,
      content: m.content,
      intent: m.intent,
      actionsTaken: m.actionsTaken,
    }));

    const result = await processAIChat({
      message,
      sessionId,
      userId: effectiveUserId || undefined,
      userEmail: effectiveSessionEmail || undefined,
      userName: effectiveSessionName || undefined,
      orderNumberContext: orderNumberContext || aiSession.orderNumberContext,
      currentProductSlug: typeof currentProductSlug === 'string' ? currentProductSlug : undefined,
      pendingOrder: aiSession.pendingOrder || null,
      verifiedGuestEmail: !effectiveUserId ? aiSession.guestEmail || undefined : undefined,
      history,
    });

    if (result.verifiedGuestEmail && !effectiveUserId) {
      aiSession.guestEmail = result.verifiedGuestEmail;
    }

    if (result.pendingOrder) {
      aiSession.pendingOrder = result.pendingOrder;
      aiSession.markModified('pendingOrder');
    } else if (aiSession.pendingOrder) {
      aiSession.pendingOrder = undefined;
      aiSession.markModified('pendingOrder');
    }

    aiSession.messages.push({
      role: 'user',
      content: message,
      timestamp: new Date(),
    });

    aiSession.messages.push({
      role: 'assistant',
      content:
        result.reply ||
        (result.orderData
          ? `Order ${result.orderData.orderNumber} (${result.orderData.status})`
          : ''),
      timestamp: new Date(),
      actionsTaken: result.actionsTaken,
      intent: result.intent,
      sources: result.sources,
    });

    if (result.intent && result.intent !== 'greeting') {
      aiSession.primaryIntent = result.intent;
    }
    const actionOrderMatch = (result.actionsTaken || [])
      .map((a) => a.match(/\bSA-\d{4}-\d{3,6}\b/i)?.[0])
      .find(Boolean);
    const msgOrderMatch = message.match(/\bSA-\d{4}-\d{3,6}\b/i);
    if (result.orderData?.orderNumber) {
      aiSession.orderNumberContext = result.orderData.orderNumber;
    } else if (result.returnData?.orderNumber) {
      aiSession.orderNumberContext = result.returnData.orderNumber;
    } else if (actionOrderMatch) {
      aiSession.orderNumberContext = actionOrderMatch.toUpperCase();
    } else if (msgOrderMatch) {
      aiSession.orderNumberContext = msgOrderMatch[0].toUpperCase();
    }
    if (result.escalated) {
      aiSession.escalated = true;
      aiSession.resolved = false;
    } else if (result.resolved) {
      aiSession.resolved = true;
    }

    await aiSession.save();

    const clientResult = { ...result };
    delete clientResult.pendingOrder;
    delete clientResult.verifiedGuestEmail;

    return NextResponse.json({
      success: true,
      sessionId,
      ...clientResult,
    });
  } catch (error) {
    console.error('POST /api/ai/chat error:', error);
    return NextResponse.json({ success: false, error: 'Failed to process AI chat' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const [, session, { sessionId, satisfactionRating, resolved }] = await Promise.all([
      connectDB(),
      auth(),
      request.json(),
    ]);
    if (!sessionId) {
      return NextResponse.json({ success: false, error: 'sessionId is required' }, { status: 400 });
    }
    const existing = await AISession.findOne({ sessionId }).select('user').lean();
    if (existing?.user && (!session?.user?.id || String(existing.user) !== String(session.user.id))) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 403 });
    }
    const updated = await AISession.findOneAndUpdate(
      { sessionId },
      {
        ...(satisfactionRating !== undefined ? { satisfactionRating } : {}),
        ...(resolved !== undefined ? { resolved } : {}),
      },
      { new: true }
    );
    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    console.error('PATCH /api/ai/chat error:', error);
    return NextResponse.json({ success: false, error: 'Failed to update session' }, { status: 500 });
  }
}
