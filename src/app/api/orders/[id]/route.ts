import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/mongodb';
import Order, { OrderStatus } from '@/lib/models/Order';
import { auth } from '@/lib/auth';
import { getAdminFromRequest } from '@/lib/adminAuth';
import { sendOrderTrackingEmail } from '@/lib/email';
import { cancelAndRefundOrder, refundOrderPayment } from '@/lib/orderLifecycle';

function extractUserId(user: unknown): string | undefined {
  if (!user) return undefined;
  if (typeof user === 'object' && user !== null && '_id' in user) {
    return String((user as { _id: unknown })._id);
  }
  return String(user);
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await getAdminFromRequest(request);
    const session = await auth();
    if (!admin && !session) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();
    const { id } = await params;

    const query = mongoose.isValidObjectId(id) ? { _id: id } : { orderNumber: id };
    const order = await Order.findOne(query)
      .populate('user', 'name email phone')
      .populate('items.product', 'name slug images')
      .lean();

    if (!order) {
      return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
    }

    const ownerId = extractUserId(order.user);

    if (!admin && ownerId !== session?.user?.id && order.guestEmail !== session?.user?.email?.toLowerCase()) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    return NextResponse.json({ success: true, data: order });
  } catch (error) {
    console.error('GET /api/orders/[id] error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch order' }, { status: 500 });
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
    const body = await request.json();
    const { status, note, paymentStatus, trackingNumber, trackingCarrier, sendEmail = true } = body;

    const query = mongoose.isValidObjectId(id) ? { _id: id } : { orderNumber: id };
    const order = await Order.findOne(query).populate('user', 'name email');
    if (!order) {
      return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
    }

    const validStatuses: OrderStatus[] = [
      'pending',
      'confirmed',
      'processing',
      'shipped',
      'delivered',
      'cancelled',
      'return_requested',
      'refunded',
    ];

    if (trackingNumber !== undefined) order.trackingNumber = trackingNumber;
    if (trackingCarrier !== undefined) order.trackingCarrier = trackingCarrier;

    // Automatic Stripe cancel + refund movement when admin cancels
    if (status === 'cancelled' && order.status !== 'cancelled') {
      const cancelRes = await cancelAndRefundOrder({
        order,
        actor: 'admin',
        reason: note || 'Cancelled by Admin',
        sendEmail,
      });
      return NextResponse.json({
        success: true,
        data: cancelRes.order,
        refunded: cancelRes.refunded,
        refundReference: cancelRes.refundReference,
        emailStatus: cancelRes.emailStatus,
      });
    }

    // Automatic Stripe refund when admin marks refunded or paymentStatus='refunded'
    if (
      (status === 'refunded' || paymentStatus === 'refunded') &&
      order.paymentStatus !== 'refunded'
    ) {
      const refundRes = await refundOrderPayment({
        order,
        actor: 'admin',
        note: note || undefined,
        preserveCancelledStatus: status !== 'refunded' && order.status === 'cancelled',
      });

      const userObj = order.user as unknown as { email?: string; name?: string } | null;
      const targetEmail = order.guestEmail || order.shippingAddress.email || userObj?.email;
      const targetName = order.guestName || order.shippingAddress.name || userObj?.name || 'Valued Customer';

      let emailStatus = null;
      if (sendEmail && targetEmail) {
        emailStatus = await sendOrderTrackingEmail({
          orderNumber: order.orderNumber,
          email: targetEmail,
          customerName: targetName,
          status: refundRes.order.status,
          trackingNumber: refundRes.order.trackingNumber,
          carrier: refundRes.order.trackingCarrier,
          note:
            note ||
            (refundRes.refundReference
              ? `Stripe refund completed (Ref: ${refundRes.refundReference}, Rs. ${(
                  refundRes.order.refundAmount || refundRes.order.total
                ).toLocaleString()}).`
              : 'Order refund completed.'),
        });
      }

      return NextResponse.json({
        success: true,
        data: refundRes.order,
        refunded: refundRes.refunded,
        refundReference: refundRes.refundReference,
        emailStatus,
      });
    }

    if (status && validStatuses.includes(status)) {
      order.status = status;
      order.statusHistory.push({
        status,
        timestamp: new Date(),
        note: note || `Order status updated to ${status}`,
      });
      if (status === 'delivered') {
        order.deliveredAt = new Date();
        if (order.paymentMethod === 'cod') {
          order.paymentStatus = 'paid';
        }
      }
    }

    if (paymentStatus) {
      order.paymentStatus = paymentStatus;
    }

    await order.save();

    const userObj = order.user as unknown as { email?: string; name?: string } | null;
    const targetEmail = order.guestEmail || order.shippingAddress.email || userObj?.email;
    const targetName = order.guestName || order.shippingAddress.name || userObj?.name || 'Valued Customer';

    let emailStatus = null;
    if (
      sendEmail &&
      targetEmail &&
      (status || note || trackingNumber !== undefined || trackingCarrier !== undefined || paymentStatus)
    ) {
      emailStatus = await sendOrderTrackingEmail({
        orderNumber: order.orderNumber,
        email: targetEmail,
        customerName: targetName,
        status: order.status,
        trackingNumber: order.trackingNumber,
        carrier: order.trackingCarrier,
        note: note || (trackingNumber ? `Tracking updated to ${trackingNumber}` : undefined),
      });
    }

    return NextResponse.json({ success: true, data: order, emailStatus });
  } catch (error) {
    console.error('PUT /api/orders/[id] error:', error);
    return NextResponse.json({ success: false, error: 'Failed to update order' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await getAdminFromRequest(request);
    const session = await auth();
    await connectDB();

    const { id } = await params;
    const query = mongoose.isValidObjectId(id) ? { _id: id } : { orderNumber: id };
    const order = await Order.findOne(query).populate('user', 'name email');
    if (!order) {
      return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const guestEmailParam = searchParams.get('email')?.toLowerCase();
    const ownerId = extractUserId(order.user);

    const isOwner =
      Boolean(admin) ||
      (session?.user?.id && ownerId === session.user.id) ||
      (guestEmailParam && order.guestEmail?.toLowerCase() === guestEmailParam);

    if (!isOwner) {
      return NextResponse.json({ success: false, error: 'Unauthorized to cancel this order' }, { status: 403 });
    }

    if (!['pending', 'confirmed'].includes(order.status)) {
      return NextResponse.json(
        { success: false, error: 'Cannot cancel order that is already processing or shipped' },
        { status: 400 }
      );
    }

    const cancelRes = await cancelAndRefundOrder({
      order,
      actor: admin ? 'admin' : 'customer',
      sendEmail: true,
    });

    return NextResponse.json({
      success: true,
      message: cancelRes.refunded
        ? `Order cancelled, Stripe refund issued (${cancelRes.refundReference}), and email sent`
        : 'Order cancelled and email sent',
      refunded: cancelRes.refunded,
      refundReference: cancelRes.refundReference,
      data: cancelRes.order,
      emailStatus: cancelRes.emailStatus,
    });
  } catch (error) {
    console.error('DELETE /api/orders/[id] error:', error);
    return NextResponse.json({ success: false, error: 'Failed to cancel order' }, { status: 500 });
  }
}
