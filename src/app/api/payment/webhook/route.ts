import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import connectDB from '@/lib/mongodb';
import Order from '@/lib/models/Order';
import Return from '@/lib/models/Return';
import { getStripeClient } from '@/lib/stripe';
import {
  cancelAndRefundOrder,
  confirmOrderStripePayment,
  syncOrderStripeFailure,
} from '@/lib/orderLifecycle';

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get('stripe-signature');
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();

    if (process.env.NODE_ENV === 'production' && (!webhookSecret || !signature)) {
      return NextResponse.json(
        { error: 'Missing Stripe webhook signature or secret' },
        { status: 400 }
      );
    }

    if (webhookSecret && !signature) {
      return NextResponse.json({ error: 'Missing stripe-signature header' }, { status: 400 });
    }

    const stripe = await getStripeClient();
    let event: Stripe.Event;

    if (webhookSecret && signature) {
      event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
    } else {
      event = JSON.parse(rawBody) as Stripe.Event;
    }

    await connectDB();

    if (event.type === 'payment_intent.succeeded') {
      const pi = event.data.object as Stripe.PaymentIntent;
      const order = await Order.findOne({ stripePaymentIntentId: pi.id });
      if (order) {
        await confirmOrderStripePayment({
          order,
          paymentIntentId: pi.id,
          sourceLabel: 'Stripe webhook payment confirmed',
        });
      }
    } else if (event.type === 'payment_intent.payment_failed') {
      const pi = event.data.object as Stripe.PaymentIntent;
      const order = await Order.findOne({ stripePaymentIntentId: pi.id });
      if (order) {
        await syncOrderStripeFailure({
          order,
          declineReason: pi.last_payment_error?.message || 'Stripe card payment failed',
          sendEmail: true,
        });
      }
    } else if (event.type === 'payment_intent.canceled') {
      const pi = event.data.object as Stripe.PaymentIntent;
      const order = await Order.findOne({ stripePaymentIntentId: pi.id });
      if (order && order.status !== 'cancelled') {
        await cancelAndRefundOrder({
          order,
          actor: 'webhook',
          reason: `Stripe PaymentIntent cancelled (${pi.id})`,
          sendEmail: true,
        });
      }
    } else if (event.type === 'charge.refunded') {
      const charge = event.data.object as Stripe.Charge;
      const piId =
        typeof charge.payment_intent === 'string'
          ? charge.payment_intent
          : charge.payment_intent?.id;
      if (piId) {
        const order = await Order.findOne({ stripePaymentIntentId: piId });
        if (order) {
          const latestRefundId = charge.refunds?.data?.[0]?.id || order.refundReference;
          const amountUSD = Math.round((charge.amount_refunded || 0) / 100) || order.total;
          const nextStatus = order.status === 'cancelled' ? 'cancelled' : 'refunded';
          const alreadyRecorded =
            order.paymentStatus === 'refunded' &&
            (!latestRefundId || order.refundReference === latestRefundId);

          if (!alreadyRecorded) {
            order.paymentStatus = 'refunded';
            order.status = nextStatus;
            order.refundAmount = amountUSD;
            if (latestRefundId) order.refundReference = latestRefundId;
            order.statusHistory.push({
              status: nextStatus,
              timestamp: new Date(),
              note: `Stripe refund synced (${latestRefundId || piId})`,
            });
            await order.save();
          }

          await Return.updateMany(
            { order: order._id, status: { $ne: 'rejected' } },
            {
              status: 'refunded',
              refundStatus: 'completed',
              ...(latestRefundId ? { refundReference: latestRefundId } : {}),
            }
          );
        }
      }
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('Stripe webhook error:', error);
    return NextResponse.json({ error: 'Webhook error' }, { status: 400 });
  }
}
