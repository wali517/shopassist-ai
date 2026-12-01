import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Order from '@/lib/models/Order';
import { getStripeClient } from '@/lib/stripe';
import { confirmOrderStripePayment, syncOrderStripeFailure } from '@/lib/orderLifecycle';

export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const { orderId, paymentIntentId, declined, declineReason } = await request.json();

    if (!orderId || !paymentIntentId) {
      return NextResponse.json({ success: false, error: 'Missing orderId or paymentIntentId' }, { status: 400 });
    }

    const stripe = await getStripeClient();
    const pi = await stripe.paymentIntents.retrieve(paymentIntentId);

    const order = await Order.findById(orderId);
    if (!order) {
      return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
    }

    if (pi.status === 'succeeded') {
      const result = await confirmOrderStripePayment({
        order,
        paymentIntentId: pi.id,
        sourceLabel: 'Stripe Card payment verified',
      });
      return NextResponse.json({
        success: true,
        data: result.order,
        emailStatus: result.emailStatus,
      });
    }

    const stripeErrMsg =
      pi.last_payment_error?.message ||
      (typeof declineReason === 'string' && declineReason.trim() ? declineReason.trim() : undefined) ||
      `Payment status is ${pi.status}`;

    if (declined || pi.last_payment_error || pi.status === 'requires_payment_method' || pi.status === 'canceled') {
      const failRes = await syncOrderStripeFailure({
        order,
        declineReason: stripeErrMsg,
        sendEmail: true,
      });
      return NextResponse.json(
        {
          success: false,
          declined: true,
          error: stripeErrMsg,
          data: failRes.order,
          emailStatus: failRes.emailStatus,
        },
        { status: 402 }
      );
    }

    return NextResponse.json(
      { success: false, error: `Payment status is ${pi.status}`, data: order },
      { status: 400 }
    );
  } catch (error) {
    console.error('POST /api/payment/confirm error:', error);
    return NextResponse.json({ success: false, error: 'Failed to confirm payment' }, { status: 500 });
  }
}
