import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import connectDB from '@/lib/mongodb';
import Order from '@/lib/models/Order';
import { getStripe } from '@/lib/stripe';
import { sendOrderConfirmationEmail, sendPaymentFailedEmail } from '@/lib/email';

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get('stripe-signature');
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    const stripe = getStripe();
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
      if (order && order.paymentStatus !== 'paid') {
        order.paymentStatus = 'paid';
        order.status = 'confirmed';
        order.statusHistory.push({
          status: 'confirmed',
          timestamp: new Date(),
          note: `Stripe webhook payment confirmed (${pi.id})`,
        });
        await order.save();
        if (order.guestEmail || order.shippingAddress.email) {
          await sendOrderConfirmationEmail({
            orderNumber: order.orderNumber,
            email: order.guestEmail || order.shippingAddress.email || '',
            customerName: order.shippingAddress.name,
            total: order.total,
            items: order.items,
            estimatedDelivery: order.estimatedDelivery,
          });
        }
      }
    } else if (event.type === 'payment_intent.payment_failed') {
      const pi = event.data.object as Stripe.PaymentIntent;
      const failedOrder = await Order.findOneAndUpdate(
        { stripePaymentIntentId: pi.id },
        {
          paymentStatus: 'failed',
          $push: { statusHistory: { status: 'pending', timestamp: new Date(), note: 'Payment failed' } },
        },
        { new: true }
      );
      const email = failedOrder?.guestEmail || failedOrder?.shippingAddress?.email;
      if (failedOrder && email) {
        await sendPaymentFailedEmail({
          email,
          customerName: failedOrder.shippingAddress?.name || 'Customer',
          orderNumber: failedOrder.orderNumber,
          total: failedOrder.total,
        });
      }
    } else if (event.type === 'charge.refunded') {
      const charge = event.data.object as Stripe.Charge;
      if (charge.payment_intent) {
        await Order.findOneAndUpdate(
          { stripePaymentIntentId: charge.payment_intent.toString() },
          { paymentStatus: 'refunded', status: 'refunded' }
        );
      }
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('Stripe webhook error:', error);
    return NextResponse.json({ error: 'Webhook error' }, { status: 400 });
  }
}
