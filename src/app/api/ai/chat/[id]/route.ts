import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/mongodb';
import AISession from '@/lib/models/AISession';
import Order from '@/lib/models/Order';
import { getAdminFromRequest } from '@/lib/adminAuth';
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

interface StoredMsg {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date | string;
  intent?: string;
  actionsTaken?: string[];
  sources?: { type: string; title: string; url?: string }[];
}

function filterRelatedMessages(
  messages: StoredMsg[],
  rawQuery: string,
  intentFilter: string,
  sessionPrimaryIntent?: string
): StoredMsg[] {
  const q = rawQuery.trim();
  const hasQuery = Boolean(q);
  const hasIntent = Boolean(intentFilter && intentFilter !== 'all');
  if (!hasQuery && !hasIntent) return messages;

  const fullRe = hasQuery ? buildFullMatchRegex(q) : null;
  const keptIndices = new Set<number>();

  for (let i = 0; i < messages.length; i++) {
    const m = messages[i];
    const partnerIdx = m.role === 'user' && messages[i + 1]?.role === 'assistant' ? i + 1 : m.role === 'assistant' && messages[i - 1]?.role === 'user' ? i - 1 : -1;

    const queryMatchesTurn =
      !fullRe ||
      fullRe.test(m.content || '') ||
      (m.actionsTaken || []).some((a) => fullRe.test(a)) ||
      fullRe.test((m.intent || '').replace(/_/g, ' '));

    let intentMatchesTurn = true;
    if (hasIntent) {
      if (m.role === 'assistant') {
        const effIntent = m.intent || sessionPrimaryIntent || 'general_inquiry';
        intentMatchesTurn = effIntent === intentFilter;
      } else if (partnerIdx !== -1) {
        const effIntent = messages[partnerIdx].intent || sessionPrimaryIntent || 'general_inquiry';
        intentMatchesTurn = effIntent === intentFilter;
      } else {
        intentMatchesTurn = (sessionPrimaryIntent || 'general_inquiry') === intentFilter;
      }
    }

    if (queryMatchesTurn && intentMatchesTurn) {
      if (hasQuery && !fullRe!.test(m.content || '') && partnerIdx !== -1) {
        // Handled cleanly via partner
      }
      keptIndices.add(i);
      if (partnerIdx !== -1) keptIndices.add(partnerIdx);
    }
  }

  if (keptIndices.size === 0) {
    return messages;
  }

  return messages.filter((_, idx) => keptIndices.has(idx));
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    await connectDB();
    await ensureSeeded();

    const { id } = await context.params;
    const searchParams = request.nextUrl.searchParams;
    const rawQuery = (searchParams.get('q') || '').trim();
    const intentFilter = (searchParams.get('intent') || 'all').trim();

    const query = mongoose.Types.ObjectId.isValid(id) ? { _id: id } : { sessionId: id };

    const sessionDoc = await AISession.findOne(query)
      .populate('user', 'name email phone')
      .populate('relatedTicket', '_id ticketNumber subject status priority')
      .lean();

    if (!sessionDoc) {
      return NextResponse.json({ success: false, error: 'Conversation not found' }, { status: 404 });
    }

    const rawMessages = (sessionDoc.messages || []) as StoredMsg[];
    const filteredMessages = filterRelatedMessages(
      rawMessages,
      rawQuery,
      intentFilter,
      sessionDoc.primaryIntent
    );

    const relatedOrder = sessionDoc.orderNumberContext
      ? await Order.findOne({ orderNumber: sessionDoc.orderNumberContext })
          .select('_id orderNumber status paymentStatus total createdAt estimatedDelivery')
          .lean()
      : null;

    return NextResponse.json({
      success: true,
      data: {
        session: {
          ...sessionDoc,
          messages: filteredMessages,
          totalMessagesCount: rawMessages.length,
        },
        relatedOrder,
      },
    });
  } catch (error) {
    console.error('GET /api/ai/chat/[id] error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch conversation' }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    await connectDB();

    const { id } = await context.params;
    const body = await request.json();
    const update: Record<string, unknown> = {};
    if (typeof body.resolved === 'boolean') update.resolved = body.resolved;
    if (typeof body.escalated === 'boolean') update.escalated = body.escalated;

    const query = mongoose.Types.ObjectId.isValid(id) ? { _id: id } : { sessionId: id };

    const updated = await AISession.findOneAndUpdate(query, update, { new: true })
      .populate('user', 'name email phone')
      .populate('relatedTicket', '_id ticketNumber subject status priority')
      .lean();

    if (!updated) {
      return NextResponse.json({ success: false, error: 'Conversation not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    console.error('PATCH /api/ai/chat/[id] error:', error);
    return NextResponse.json({ success: false, error: 'Failed to update conversation' }, { status: 500 });
  }
}
