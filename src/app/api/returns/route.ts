import { NextRequest, NextResponse } from 'next/server';
import { differenceInDays } from 'date-fns';
import connectDB from '@/lib/mongodb';
import Return from '@/lib/models/Return';
import Order from '@/lib/models/Order';
import Ticket from '@/lib/models/Ticket';
import { auth } from '@/lib/auth';
import { getAdminFromRequest } from '@/lib/adminAuth';
import { sendReturnEmail } from '@/lib/email';
import { ensureSeeded } from '@/lib/seed';
import { refundOrderPayment, verifyOrderAccess } from '@/lib/orderLifecycle';

export async function GET(request: NextRequest) {
  try {
    await connectDB();
    await ensureSeeded();

    const admin = await getAdminFromRequest(request);
    const session = await auth();
    if (!admin && !session) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const filter: Record<string, any> = {};
    if (!admin && session?.user) {
      filter.$or = [{ user: session.user.id }, { customerEmail: session.user.email?.toLowerCase() }];
    }

    const returns = await Return.find(filter)
      .select('-__v')
      .populate('order', 'orderNumber total status')
      .populate('user', 'name email')
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json({ success: true, data: returns });
  } catch (error) {
    console.error('GET /api/returns error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch returns' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const [admin, session] = await Promise.all([getAdminFromRequest(request), auth()]);
    const body = await request.json();
    const { orderNumber, items, reason, description, customerEmail } = body;

    if (!orderNumber || !reason) {
      return NextResponse.json({ success: false, error: 'Order number and reason are required' }, { status: 400 });
    }

    const order = await Order.findOne({
      orderNumber: new RegExp(`^${String(orderNumber).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
    });
    if (!order) {
      return NextResponse.json({ success: false, error: `Order ${orderNumber} not found` }, { status: 404 });
    }

    const access = verifyOrderAccess({
      order,
      isAdmin: Boolean(admin),
      sessionUserId: session?.user?.id,
      sessionUserEmail: session?.user?.email,
      providedEmail: typeof customerEmail === 'string' ? customerEmail : undefined,
    });
    if (!access.allowed) {
      return NextResponse.json(
        {
          success: false,
          error:
            access.reason === 'unauthenticated'
              ? 'Please sign in or provide your checkout email address to submit a return.'
              : 'You are not authorized to submit a return for this order.',
        },
        { status: access.reason === 'unauthenticated' ? 401 : 403 }
      );
    }

    if (order.status !== 'delivered') {
      return NextResponse.json(
        { success: false, error: `Order ${order.orderNumber} is currently ${order.status}. Only delivered orders are eligible for returns.` },
        { status: 400 }
      );
    }

    const deliveredDate = order.deliveredAt || order.updatedAt;
    const days = differenceInDays(new Date(), new Date(deliveredDate));
    if (days > 30) {
      return NextResponse.json(
        { success: false, error: `Return window expired (${days} days since delivery; policy limit is 30 days).` },
        { status: 400 }
      );
    }

    const returnItems =
      items && items.length > 0
        ? items
        : order.items.map((i) => ({
            product: i.product,
            name: i.name,
            quantity: i.quantity,
            price: i.price,
            reason,
            condition: 'unopened',
          }));

    const refundAmount = returnItems.reduce(
      (sum: number, item: { price: number; quantity: number }) => sum + item.price * item.quantity,
      0
    );

    const isLiveStripeOrder =
      order.paymentMethod === 'stripe' &&
      order.paymentStatus === 'paid' &&
      Boolean(order.stripePaymentIntentId?.startsWith('pi_'));

    const returnNumber = `RET-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;
    let refundReference = `REF-${Date.now().toString().slice(-6)}`;
    let returnStatus: 'pending' | 'refunded' = 'pending';
    let refundStatus: 'initiated' | 'completed' = 'initiated';
    const email = customerEmail || order.guestEmail || order.shippingAddress.email || session?.user?.email || '';

    if (isLiveStripeOrder) {
      const stripeRes = await refundOrderPayment({
        order,
        actor: 'customer',
        amountUSD: refundAmount,
        note: `Return ${returnNumber} submitted — automatic Stripe refund processed`,
      });
      if (stripeRes.refunded && stripeRes.refundReference) {
        refundReference = stripeRes.refundReference;
        returnStatus = 'refunded';
        refundStatus = 'completed';
      }
    } else {
      order.status = 'return_requested';
      order.refundReference = refundReference;
      order.refundAmount = refundAmount;
      order.statusHistory.push({
        status: 'return_requested',
        timestamp: new Date(),
        note: `Return ${returnNumber} submitted (Refund workflow ${refundReference})`,
      });
      await order.save();
    }

    const ret = await Return.create({
      returnNumber,
      order: order._id,
      orderNumber: order.orderNumber,
      user: order.user || session?.user?.id,
      customerEmail: email,
      customerName: order.shippingAddress.name,
      items: returnItems,
      reason,
      description,
      status: returnStatus,
      refundAmount,
      refundStatus,
      refundReference,
      refundMethod: order.paymentMethod || 'stripe',
      initiatedByAI: false,
      statusHistory: [
        {
          status: returnStatus,
          timestamp: new Date(),
          note: isLiveStripeOrder
            ? `Return request submitted & Stripe refund processed (${refundReference})`
            : 'Return request submitted',
        },
      ],
    });

    await Ticket.create({
      ticketNumber: `TKT-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`,
      user: order.user || session?.user?.id,
      guestEmail: email || 'customer@shopassist.ai',
      guestName: order.shippingAddress.name,
      subject: `New Return Request — ${returnNumber} (${order.orderNumber})`,
      category: 'return',
      status: 'open',
      priority: 'medium',
      relatedOrder: order._id,
      relatedReturn: ret._id,
      messages: [
        {
          sender: 'user',
          content: `Return request ${returnNumber} created for $${refundAmount.toLocaleString()}. Reason: ${reason}. ${description || ''}`,
          timestamp: new Date(),
        },
      ],
    });

    if (email) {
      await sendReturnEmail({
        email,
        customerName: order.shippingAddress.name,
        orderNumber: order.orderNumber,
        returnNumber,
        refundReference,
        refundAmount,
        status: returnStatus,
      });
    }

    return NextResponse.json({ success: true, data: ret }, { status: 201 });
  } catch (error) {
    console.error('POST /api/returns error:', error);
    return NextResponse.json({ success: false, error: 'Failed to create return request' }, { status: 500 });
  }
}
