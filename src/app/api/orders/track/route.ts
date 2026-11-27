import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Order from '@/lib/models/Order';
import { sendOrderTrackingEmail } from '@/lib/email';

export async function GET(request: NextRequest) {
  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const orderNumber = searchParams.get('order')?.trim();
    const email = searchParams.get('email')?.trim().toLowerCase();

    if (!orderNumber) {
      return NextResponse.json({ success: false, error: 'Order number is required' }, { status: 400 });
    }

    const order = await Order.findOne({ orderNumber: new RegExp(`^${orderNumber}$`, 'i') })
      .populate('items.product', 'name slug images')
      .lean();

    if (!order) {
      return NextResponse.json({ success: false, error: `Order ${orderNumber} not found` }, { status: 404 });
    }

    if (email && order.guestEmail && order.guestEmail.toLowerCase() !== email && order.shippingAddress.email?.toLowerCase() !== email) {
      return NextResponse.json({ success: false, error: 'Order number and email do not match' }, { status: 403 });
    }

    return NextResponse.json({ success: true, data: order });
  } catch (error) {
    console.error('GET /api/orders/track error:', error);
    return NextResponse.json({ success: false, error: 'Failed to track order' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    await connectDB();
    const body = await request.json();
    const { orderNumber, action, shippingAddress, reason } = body;

    const order = await Order.findOne({ orderNumber: new RegExp(`^${orderNumber}$`, 'i') });
    if (!order) {
      return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
    }

    if (action === 'update_address') {
      if (!['pending', 'confirmed'].includes(order.status)) {
        return NextResponse.json(
          { success: false, error: 'Address cannot be changed once order is processing or shipped' },
          { status: 400 }
        );
      }
      order.shippingAddress = { ...order.shippingAddress, ...shippingAddress };
      order.statusHistory.push({
        status: order.status,
        timestamp: new Date(),
        note: `Delivery address updated to ${order.shippingAddress.street}, ${order.shippingAddress.city}`,
      });
      await order.save();

      const targetEmail = order.guestEmail || order.shippingAddress.email;
      if (targetEmail) {
        await sendOrderTrackingEmail({
          orderNumber: order.orderNumber,
          email: targetEmail,
          customerName: order.shippingAddress.name,
          status: order.status,
          trackingNumber: order.trackingNumber,
          carrier: order.trackingCarrier,
          note: `Delivery address updated to ${order.shippingAddress.street}, ${order.shippingAddress.city}, ${order.shippingAddress.province || ''}`.trim(),
        });
      }
      return NextResponse.json({ success: true, data: order });
    }

    if (action === 'cancel') {
      if (!['pending', 'confirmed'].includes(order.status)) {
        return NextResponse.json(
          { success: false, error: 'Order already dispatched; please submit a return after delivery' },
          { status: 400 }
        );
      }
      order.status = 'cancelled';
      order.cancelledAt = new Date();
      order.cancellationReason = reason || 'Cancelled by customer via Order Tracking';
      order.statusHistory.push({
        status: 'cancelled',
        timestamp: new Date(),
        note: order.cancellationReason,
      });
      await order.save();

      const targetEmail = order.guestEmail || order.shippingAddress.email;
      if (targetEmail) {
        await sendOrderTrackingEmail({
          orderNumber: order.orderNumber,
          email: targetEmail,
          customerName: order.shippingAddress.name,
          status: 'cancelled',
          note: order.cancellationReason,
        });
      }
      return NextResponse.json({ success: true, data: order });
    }

    return NextResponse.json({ success: false, error: 'Unsupported action' }, { status: 400 });
  } catch (error) {
    console.error('PATCH /api/orders/track error:', error);
    return NextResponse.json({ success: false, error: 'Failed to update order' }, { status: 500 });
  }
}
