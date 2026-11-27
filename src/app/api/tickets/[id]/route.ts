import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Ticket from '@/lib/models/Ticket';
import { getAdminFromRequest } from '@/lib/adminAuth';
import { sendTicketReplyEmail } from '@/lib/email';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    await connectDB();
    const { id } = await params;
    const ticket = await Ticket.findById(id).populate('user', 'name email').populate('relatedOrder').lean();
    if (!ticket) {
      return NextResponse.json({ success: false, error: 'Ticket not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: ticket });
  } catch (error) {
    console.error('GET /api/tickets/[id] error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch ticket' }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    await connectDB();
    const { id } = await params;
    const { status, priority, replyMessage } = bodyOrEmpty(await request.json());

    const ticket = await Ticket.findById(id).populate('user', 'name email');
    if (!ticket) {
      return NextResponse.json({ success: false, error: 'Ticket not found' }, { status: 404 });
    }

    const prevStatus = ticket.status;
    if (status) {
      ticket.status = status;
      if (status === 'resolved' || status === 'closed') {
        ticket.resolvedAt = new Date();
      }
    }
    if (priority) ticket.priority = priority;
    const trimmedReply = replyMessage?.trim() || '';
    if (trimmedReply) {
      ticket.messages.push({
        sender: 'admin',
        content: trimmedReply,
        timestamp: new Date(),
      });
    }

    await ticket.save();

    const userObj = ticket.user as unknown as { name?: string; email?: string } | null;
    const targetEmail = ticket.guestEmail || userObj?.email;
    const targetName = ticket.guestName || userObj?.name || 'Customer';

    let emailStatus = null;
    if (targetEmail && (trimmedReply || (status && status !== prevStatus))) {
      emailStatus = await sendTicketReplyEmail({
        email: targetEmail,
        customerName: targetName,
        ticketNumber: ticket.ticketNumber,
        subject: ticket.subject,
        status: ticket.status,
        replyMessage: trimmedReply || undefined,
      });
    }

    return NextResponse.json({ success: true, data: ticket, emailStatus });
  } catch (error) {
    console.error('PUT /api/tickets/[id] error:', error);
    return NextResponse.json({ success: false, error: 'Failed to update ticket' }, { status: 500 });
  }
}

function bodyOrEmpty(v: { status?: 'open' | 'in_progress' | 'waiting_customer' | 'resolved' | 'closed'; priority?: 'low' | 'medium' | 'high' | 'urgent'; replyMessage?: string }) {
  return v || {};
}
