import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Order from '@/lib/models/Order';
import Product from '@/lib/models/Product';
import { getStripe } from '@/lib/stripe';
import { sendOrderConfirmationEmail } from '@/lib/email';

export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const { orderId, paymentIntentId } = await request.json();

    if (!orderId || !paymentIntentId) {
      return NextResponse.json({ success: false, error: 'Missing orderId or paymentIntentId' }, { status: 400 });
    }

    const stripe = getStripe();
    const pi = await stripe.paymentIntents.retrieve(paymentIntentId);

    if (pi.status !== 'succeeded') {
      return NextResponse.json(
        { success: false, error: `Payment status is ${pi.status}` },
        { status: 400 }
      );
    }

    const order = await Order.findById(orderId);
    if (!order) {
      return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
    }

    if (order.paymentStatus !== 'paid') {
      order.paymentStatus = 'paid';
      order.status = 'confirmed';
      order.stripePaymentIntentId = pi.id;
      order.statusHistory.push({
        status: 'confirmed',
        timestamp: new Date(),
        note: `Stripe Card payment verified (${pi.id})`,
      });
      await order.save();

      for (const item of order.items) {
        await Product.findByIdAndUpdate(item.product, {
          $inc: { stock: -item.quantity, soldCount: item.quantity },
        });
      }

      const email = order.guestEmail || order.shippingAddress.email;
      if (email) {
        await sendOrderConfirmationEmail({
          orderNumber: order.orderNumber,
          email,
          customerName: order.shippingAddress.name,
          total: order.total,
          items: order.items,
          estimatedDelivery: order.estimatedDelivery,
        });
      }
    }

    return NextResponse.json({ success: true, data: order });
  } catch (error) {
    console.error('POST /api/payment/confirm error:', error);
    return NextResponse.json({ success: false, error: 'Failed to confirm payment' }, { status: 500 });
  }
}
