import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import AISession from '@/lib/models/AISession';
import { auth } from '@/lib/auth';
import { getAdminFromRequest } from '@/lib/adminAuth';
import { processAIChat } from '@/lib/ai';
import { ensureSeeded } from '@/lib/seed';

export async function GET(request: NextRequest) {
  try {
    const admin = await getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    await connectDB();
    await ensureSeeded();

    const sessions = await AISession.find({})
      .populate('user', 'name email')
      .populate('relatedTicket', 'ticketNumber status')
      .sort({ updatedAt: -1 })
      .limit(50)
      .lean();

    const totalConversations = await AISession.countDocuments();
    const resolvedConversations = await AISession.countDocuments({ resolved: true });
    const escalatedConversations = await AISession.countDocuments({ escalated: true });

    const ratingAgg = await AISession.aggregate([
      { $match: { satisfactionRating: { $exists: true, $gt: 0 } } },
      { $group: { _id: null, avg: { $avg: '$satisfactionRating' }, count: { $sum: 1 } } },
    ]);

    const intentAgg = await AISession.aggregate([
      { $group: { _id: '$primaryIntent', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);

    const avgSatisfaction = ratingAgg[0]?.avg ? Number(ratingAgg[0].avg.toFixed(1)) : 4.8;
    const resolutionRate = totalConversations > 0 ? Number(((resolvedConversations / totalConversations) * 100).toFixed(1)) : 0;

    return NextResponse.json({
      success: true,
      data: {
        sessions,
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
    await connectDB();
    await ensureSeeded();

    const session = await auth();
    const body = await request.json();
    const {
      message,
      sessionId: incomingSessionId,
      orderNumberContext,
      userEmail: clientEmail,
      userName: clientName,
      tabAuthenticated,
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
    if (!aiSession) {
      aiSession = await AISession.create({
        sessionId,
        user: effectiveUserId || undefined,
        guestEmail: effectiveSessionEmail || clientEmail || undefined,
        messages: [],
        orderNumberContext,
      });
    }

    const history = aiSession.messages.slice(-8).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const result = await processAIChat({
      message,
      sessionId,
      userId: effectiveUserId,
      userEmail: effectiveSessionEmail || (allowSessionUser ? aiSession.guestEmail : undefined) || clientEmail,
      userName: effectiveSessionName || clientName,
      orderNumberContext: orderNumberContext || aiSession.orderNumberContext,
      history,
    });

    aiSession.messages.push({
      role: 'user',
      content: message,
      timestamp: new Date(),
    });

    aiSession.messages.push({
      role: 'assistant',
      content: result.reply,
      timestamp: new Date(),
      actionsTaken: result.actionsTaken,
      intent: result.intent,
      sources: result.sources,
    });

    if (result.intent && result.intent !== 'greeting') {
      aiSession.primaryIntent = result.intent;
    }
    if (result.orderData?.orderNumber) {
      aiSession.orderNumberContext = result.orderData.orderNumber;
    }
    if (result.escalated) {
      aiSession.escalated = true;
      aiSession.resolved = false;
    } else if (result.resolved) {
      aiSession.resolved = true;
    }

    await aiSession.save();

    return NextResponse.json({
      success: true,
      sessionId,
      ...result,
    });
  } catch (error) {
    console.error('POST /api/ai/chat error:', error);
    return NextResponse.json({ success: false, error: 'Failed to process AI chat' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    await connectDB();
    const { sessionId, satisfactionRating, resolved } = await request.json();
    if (!sessionId) {
      return NextResponse.json({ success: false, error: 'sessionId is required' }, { status: 400 });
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
