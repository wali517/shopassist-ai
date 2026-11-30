import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Ticket from '@/lib/models/Ticket';
import { auth } from '@/lib/auth';
import { getAdminFromRequest } from '@/lib/adminAuth';
import { ensureSeeded } from '@/lib/seed';
import { sendTicketCreatedEmail } from '@/lib/email';

export async function GET(request: NextRequest) {
  try {
    await connectDB();
    await ensureSeeded();

    const admin = await getAdminFromRequest(request);
    const session = await auth();
    if (!admin && !session) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const priority = searchParams.get('priority');

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const filter: Record<string, any> = {};
    if (!admin && session?.user) {
      filter.$or = [{ user: session.user.id }, { guestEmail: session.user.email?.toLowerCase() }];
    }
    if (status && status !== 'all') filter.status = status;
    if (priority && priority !== 'all') filter.priority = priority;

    const tickets = await Ticket.find(filter)
      .select('-__v')
      .populate('user', 'name email')
      .populate('relatedOrder', 'orderNumber status')
      .sort({ updatedAt: -1 })
      .lean();

    return NextResponse.json({ success: true, data: tickets });
  } catch (error) {
    console.error('GET /api/tickets error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch tickets' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const session = await auth();
    const body = await request.json();
    const { name, email, subject, message, category = 'general', priority = 'medium' } = body;

    if (!subject || !message) {
      return NextResponse.json({ success: false, error: 'Subject and message are required' }, { status: 400 });
    }

    const ticketNumber = `TKT-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;

    const customerEmail = (email || session?.user?.email || '').trim();
    const customerName = (name || session?.user?.name || 'Customer').trim();

    const ticket = await Ticket.create({
      ticketNumber,
      user: session?.user?.id || undefined,
      guestEmail: customerEmail || 'guest@shopassist.ai',
      guestName: customerName,
      subject,
      category,
      priority,
      status: 'open',
      messages: [{ sender: 'user', content: message, timestamp: new Date() }],
    });

    let emailStatus = null;
    if (customerEmail) {
      emailStatus = await sendTicketCreatedEmail({
        email: customerEmail,
        customerName,
        ticketNumber,
        subject,
        message,
      });
    }

    return NextResponse.json({ success: true, data: ticket, emailStatus }, { status: 201 });
  } catch (error) {
    console.error('POST /api/tickets error:', error);
    return NextResponse.json({ success: false, error: 'Failed to create ticket' }, { status: 500 });
  }
}
