import { IOrder } from '@/lib/models/Order';
import Product from '@/lib/models/Product';
import Return from '@/lib/models/Return';
import { refundStripePaymentIntent } from '@/lib/stripe';
import { sendOrderConfirmationEmail, sendOrderTrackingEmail, sendPaymentFailedEmail } from '@/lib/email';

export function verifyOrderAccess(params: {
  order: {
    user?: unknown;
    guestEmail?: string | null;
    shippingAddress?: { email?: string | null } | null;
  };
  isAdmin?: boolean;
  sessionUserId?: string;
  sessionUserEmail?: string | null;
  providedEmail?: string | null;
}): { allowed: boolean; reason?: 'unauthenticated' | 'forbidden' } {
  const { order, isAdmin, sessionUserId, sessionUserEmail, providedEmail } = params;
  if (isAdmin) return { allowed: true };

  const orderUserId =
    order.user && typeof order.user === 'object' && '_id' in order.user
      ? String((order.user as { _id: unknown })._id)
      : order.user
        ? String(order.user)
        : undefined;
  const guestEmail = order.guestEmail?.trim().toLowerCase();
  const shipEmail = order.shippingAddress?.email?.trim().toLowerCase();
  const normSessionEmail = sessionUserEmail?.trim().toLowerCase();
  const normProvidedEmail = providedEmail?.trim().toLowerCase();

  if (sessionUserId) {
    if (orderUserId && orderUserId === sessionUserId) return { allowed: true };
    if (normSessionEmail && (guestEmail === normSessionEmail || shipEmail === normSessionEmail)) {
      return { allowed: true };
    }
    if (normProvidedEmail && (guestEmail === normProvidedEmail || shipEmail === normProvidedEmail)) {
      return { allowed: true };
    }
    return { allowed: false, reason: 'forbidden' };
  }

  if (!normProvidedEmail) {
    return { allowed: false, reason: 'unauthenticated' };
  }
  if (guestEmail === normProvidedEmail || shipEmail === normProvidedEmail) {
    return { allowed: true };
  }
  return { allowed: false, reason: 'forbidden' };
}

function extractCustomerTarget(order: IOrder): { email?: string; name: string } {
  const userObj =
    order.user && typeof order.user === 'object' && 'email' in order.user
      ? (order.user as unknown as { email?: string; name?: string })
      : null;
  const email = order.guestEmail || order.shippingAddress?.email || userObj?.email;
  const name = order.guestName || order.shippingAddress?.name || userObj?.name || 'Valued Customer';
  return { email, name };
}

async function restoreOrderStock(order: IOrder) {
  for (const item of order.items) {
    if (item.product) {
      await Product.findByIdAndUpdate(item.product, { $inc: { stock: item.quantity } });
    }
  }
}

export async function confirmOrderStripePayment(params: {
  order: IOrder;
  paymentIntentId: string;
  sourceLabel?: string;
}) {
  const { order, paymentIntentId, sourceLabel = 'Stripe Card payment verified' } = params;
  if (order.paymentStatus === 'paid') {
    return { order, alreadyConfirmed: true, emailStatus: null };
  }

  order.paymentStatus = 'paid';
  if (order.status === 'pending') {
    order.status = 'confirmed';
  }
  order.stripePaymentIntentId = paymentIntentId;
  order.statusHistory.push({
    status: order.status,
    timestamp: new Date(),
    note: `${sourceLabel} (${paymentIntentId})`,
  });
  await order.save();

  for (const item of order.items) {
    if (item.product) {
      await Product.findByIdAndUpdate(item.product, {
        $inc: { stock: -item.quantity, soldCount: item.quantity },
      });
    }
  }

  const { email, name } = extractCustomerTarget(order);
  let emailStatus = null;
  if (email) {
    emailStatus = await sendOrderConfirmationEmail({
      orderNumber: order.orderNumber,
      email,
      customerName: name,
      total: order.total,
      items: order.items,
      estimatedDelivery: order.estimatedDelivery,
    });
  }

  return { order, alreadyConfirmed: false, emailStatus };
}

export async function syncOrderStripeFailure(params: {
  order: IOrder;
  declineReason?: string;
  sendEmail?: boolean;
}) {
  const { order, declineReason = 'Card payment declined by issuer', sendEmail = true } = params;
  if (order.paymentStatus === 'paid') {
    return { order, emailStatus: null };
  }

  const alreadyLogged = order.statusHistory.some(
    (h) => h.note === `Stripe payment declined: ${declineReason}`
  );
  order.paymentStatus = 'failed';
  if (!alreadyLogged) {
    order.statusHistory.push({
      status: order.status,
      timestamp: new Date(),
      note: `Stripe payment declined: ${declineReason}`,
    });
  }
  await order.save();

  let emailStatus = null;
  const { email, name } = extractCustomerTarget(order);
  if (sendEmail && email && !alreadyLogged) {
    emailStatus = await sendPaymentFailedEmail({
      email,
      customerName: name,
      orderNumber: order.orderNumber,
      total: order.total,
    });
  }

  return { order, emailStatus };
}

export async function refundOrderPayment(params: {
  order: IOrder;
  actor: 'customer' | 'admin' | 'ai' | 'webhook';
  amountPKR?: number;
  note?: string;
  preserveCancelledStatus?: boolean;
}) {
  const { order, actor, amountPKR, note, preserveCancelledStatus = false } = params;
  const refundAmt = amountPKR && amountPKR > 0 ? amountPKR : order.total;
  let refundId = order.refundReference;
  let refundNote = note || '';
  let isLiveStripeRefund = false;

  if (order.paymentMethod === 'stripe' && order.stripePaymentIntentId?.startsWith('pi_')) {
    const stripeRes = await refundStripePaymentIntent({
      paymentIntentId: order.stripePaymentIntentId,
      amountPKR: amountPKR && amountPKR > 0 ? amountPKR : undefined,
      reason: 'requested_by_customer',
      metadata: {
        orderNumber: order.orderNumber,
        actor,
      },
    });
    if (stripeRes.refunded && stripeRes.refundId) {
      refundId = stripeRes.refundId;
      isLiveStripeRefund = true;
      order.paymentStatus = 'refunded';
      order.refundReference = refundId;
      order.refundAmount = stripeRes.amountRefundedPKR || refundAmt;
      refundNote = refundNote || stripeRes.note;
    } else if (stripeRes.canceledIntent) {
      refundNote = refundNote || stripeRes.note;
    }
  } else if (order.paymentStatus === 'paid') {
    refundId = refundId || `REF-${Date.now().toString().slice(-6)}`;
    order.paymentStatus = 'refunded';
    order.refundReference = refundId;
    order.refundAmount = refundAmt;
    refundNote =
      refundNote ||
      (order.paymentMethod === 'stripe'
        ? `Automatic Stripe refund recorded (${refundId})`
        : `Refund recorded (${refundId})`);
  }

  const nextStatus =
    preserveCancelledStatus && order.status === 'cancelled' ? 'cancelled' : 'refunded';

  if (order.paymentStatus === 'refunded' || nextStatus === 'refunded') {
    order.status = nextStatus;
    order.statusHistory.push({
      status: nextStatus,
      timestamp: new Date(),
      note: refundNote || `Payment refunded ($${refundAmt.toLocaleString()}) by ${actor}`,
    });
  }

  await order.save();

  if (order.paymentStatus === 'refunded') {
    await Return.updateMany(
      { order: order._id, status: { $ne: 'rejected' } },
      {
        status: 'refunded',
        refundStatus: 'completed',
        ...(refundId ? { refundReference: refundId } : {}),
        $push: {
          statusHistory: {
            status: 'refunded',
            timestamp: new Date(),
            note: refundNote || `Refund completed (${refundId || 'Stripe'})`,
          },
        },
      }
    );
  }

  return {
    order,
    refunded: order.paymentStatus === 'refunded',
    isLiveStripeRefund,
    refundReference: refundId,
    refundNote,
  };
}

export async function cancelAndRefundOrder(params: {
  order: IOrder;
  actor: 'customer' | 'admin' | 'ai' | 'webhook';
  reason?: string;
  sendEmail?: boolean;
}) {
  const { order, actor, reason, sendEmail = true } = params;
  const wasAlreadyCancelled = order.status === 'cancelled';

  const cancelReason =
    reason ||
    (actor === 'admin'
      ? 'Cancelled by administrator'
      : actor === 'ai'
      ? 'Cancelled via AI Support'
      : 'Cancelled by customer');

  if (!wasAlreadyCancelled) {
    order.status = 'cancelled';
    order.cancelledAt = new Date();
    order.cancellationReason = cancelReason;
    await restoreOrderStock(order);
  }

  let refunded = order.paymentStatus === 'refunded';
  let refundReference = order.refundReference;
  let refundNote = '';

  if (order.paymentMethod === 'stripe') {
    if (order.stripePaymentIntentId?.startsWith('pi_')) {
      const stripeRes = await refundStripePaymentIntent({
        paymentIntentId: order.stripePaymentIntentId,
        reason: 'requested_by_customer',
        metadata: {
          orderNumber: order.orderNumber,
          actor,
          cancellationReason: cancelReason,
        },
      });
      if (stripeRes.refunded && stripeRes.refundId) {
        order.paymentStatus = 'refunded';
        order.refundReference = stripeRes.refundId;
        order.refundAmount = stripeRes.amountRefundedPKR || order.total;
        refunded = true;
        refundReference = stripeRes.refundId;
        refundNote = stripeRes.note;
      } else {
        refundNote = stripeRes.note;
      }
    } else if (order.paymentStatus === 'paid') {
      refundReference = order.refundReference || `REF-${Date.now().toString().slice(-6)}`;
      order.paymentStatus = 'refunded';
      order.refundReference = refundReference;
      order.refundAmount = order.total;
      refunded = true;
      refundNote = `Automatic Stripe refund issued (${refundReference})`;
    }
  }

  order.statusHistory.push({
    status: 'cancelled',
    timestamp: new Date(),
    note: refundNote ? `${cancelReason} — ${refundNote}` : cancelReason,
  });

  await order.save();

  let emailStatus = null;
  const { email, name } = extractCustomerTarget(order);
  if (sendEmail && email) {
    const emailNote = refunded
      ? `${cancelReason}. Automatic Stripe refund issued (Ref: ${refundReference}, Amount: $${(
          order.refundAmount || order.total
        ).toLocaleString()}).`
      : cancelReason;
    emailStatus = await sendOrderTrackingEmail({
      orderNumber: order.orderNumber,
      email,
      customerName: name,
      status: 'cancelled',
      note: emailNote,
    });
  }

  return {
    order,
    refunded,
    refundReference,
    refundNote,
    emailStatus,
  };
}
