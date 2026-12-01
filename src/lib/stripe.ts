import Stripe from 'stripe';
import connectDB from '@/lib/mongodb';
import StoreSettings from '@/lib/models/StoreSettings';

let stripeInstance: Stripe | null = null;
let cachedKey = '';

export function getStripe(): Stripe {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secretKey) {
    throw new Error('STRIPE_SECRET_KEY environment variable is not configured');
  }
  if (!stripeInstance || cachedKey !== secretKey) {
    cachedKey = secretKey;
    stripeInstance = new Stripe(secretKey, {
      typescript: true,
    });
  }
  return stripeInstance;
}

export async function getStripeClient(): Promise<Stripe> {
  let secretKey = process.env.STRIPE_SECRET_KEY?.trim() || '';
  if (!secretKey) {
    await connectDB();
    const doc = await StoreSettings.findOne({ key: 'global' }).select('+stripeSecretKey').lean();
    secretKey = doc?.stripeSecretKey?.trim() || '';
  }
  if (!secretKey) {
    throw new Error('Stripe secret key is not configured in environment or StoreSettings');
  }
  if (!stripeInstance || cachedKey !== secretKey) {
    cachedKey = secretKey;
    stripeInstance = new Stripe(secretKey, {
      typescript: true,
    });
  }
  return stripeInstance;
}

export async function createCardPaymentIntent(params: {
  amountPKR: number;
  orderNumber: string;
  orderId: string;
  customerEmail: string;
  customerName: string;
}) {
  const stripe = await getStripeClient();
  const amountInSmallestUnit = Math.max(Math.round(params.amountPKR * 100), 20000);

  const paymentIntent = await stripe.paymentIntents.create({
    amount: amountInSmallestUnit,
    currency: 'pkr',
    receipt_email: params.customerEmail,
    description: `ShopAssist AI Order ${params.orderNumber}`,
    metadata: {
      orderId: params.orderId,
      orderNumber: params.orderNumber,
      customerName: params.customerName,
    },
  });

  return paymentIntent;
}

export interface StripeRefundResult {
  executed: boolean;
  refunded: boolean;
  canceledIntent: boolean;
  refundId?: string;
  status: string;
  amountRefundedPKR?: number;
  note: string;
}

export async function refundStripePaymentIntent(params: {
  paymentIntentId: string;
  amountPKR?: number;
  reason?: 'requested_by_customer' | 'duplicate' | 'fraudulent';
  metadata?: Record<string, string>;
}): Promise<StripeRefundResult> {
  const stripe = await getStripeClient();
  const pi = await stripe.paymentIntents.retrieve(params.paymentIntentId);

  if (pi.status === 'succeeded') {
    const existingRefunds = await stripe.refunds.list({
      payment_intent: params.paymentIntentId,
      limit: 5,
    });
    const fullExisting = existingRefunds.data.find(
      (r) => r.status === 'succeeded' || r.status === 'pending'
    );
    if (fullExisting && !params.amountPKR) {
      return {
        executed: true,
        refunded: true,
        canceledIntent: false,
        refundId: fullExisting.id,
        status: fullExisting.status || 'succeeded',
        amountRefundedPKR: Math.round((fullExisting.amount || 0) / 100),
        note: `Stripe refund verified (${fullExisting.id})`,
      };
    }

    const amountUnits =
      typeof params.amountPKR === 'number' && params.amountPKR > 0
        ? Math.min(Math.round(params.amountPKR * 100), pi.amount_received || pi.amount)
        : undefined;

    const refund = await stripe.refunds.create({
      payment_intent: params.paymentIntentId,
      ...(amountUnits ? { amount: amountUnits } : {}),
      reason: params.reason || 'requested_by_customer',
      metadata: params.metadata,
    });

    return {
      executed: true,
      refunded: true,
      canceledIntent: false,
      refundId: refund.id,
      status: refund.status || 'succeeded',
      amountRefundedPKR: Math.round((refund.amount || 0) / 100),
      note: `Automatic Stripe refund completed (${refund.id})`,
    };
  }

  if (['requires_payment_method', 'requires_confirmation', 'requires_action'].includes(pi.status)) {
    const cancelled = await stripe.paymentIntents.cancel(params.paymentIntentId, {
      cancellation_reason: 'requested_by_customer',
    });
    return {
      executed: true,
      refunded: false,
      canceledIntent: true,
      status: cancelled.status,
      note: `Unpaid Stripe PaymentIntent cancelled (${cancelled.id})`,
    };
  }

  if (pi.status === 'canceled') {
    return {
      executed: true,
      refunded: false,
      canceledIntent: true,
      status: 'canceled',
      note: `Stripe PaymentIntent already cancelled (${pi.id})`,
    };
  }

  return {
    executed: false,
    refunded: false,
    canceledIntent: false,
    status: pi.status,
    note: `Stripe PaymentIntent status is ${pi.status}`,
  };
}
