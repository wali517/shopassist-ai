import Stripe from 'stripe';

let stripeInstance: Stripe | null = null;

export function getStripe(): Stripe {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    throw new Error('STRIPE_SECRET_KEY environment variable is not configured');
  }
  if (!stripeInstance) {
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
  const stripe = getStripe();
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
