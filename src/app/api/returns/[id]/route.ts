import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Return from '@/lib/models/Return';
import Order from '@/lib/models/Order';
import { getAdminFromRequest } from '@/lib/adminAuth';
import { sendReturnEmail } from '@/lib/email';
import { cancelAndRefundOrder, refundOrderPayment } from '@/lib/orderLifecycle';

export async function GET(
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
    const ret = await Return.findById(id).populate('order').populate('user', 'name email').lean();
    if (!ret) {
      return NextResponse.json({ success: false, error: 'Return not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: ret });
  } catch (error) {
    console.error('GET /api/returns/[id] error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch return' }, { status: 500 });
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
    const { status, refundStatus, adminNote } = await request.json();

    const ret = await Return.findById(id);
    if (!ret) {
      return NextResponse.json({ success: false, error: 'Return not found' }, { status: 404 });
    }

    const order = await Order.findById(ret.order);

    if (adminNote !== undefined) ret.adminNote = adminNote;

    const isCancellationReq =
      order && ['pending', 'confirmed'].includes(order.status) && /cancel/i.test(ret.reason || '');
    const isStripePaid =
      Boolean(order) &&
      order!.paymentMethod === 'stripe' &&
      order!.paymentStatus === 'paid' &&
      Boolean(order!.stripePaymentIntentId?.startsWith('pi_'));

    const shouldAutoStripeRefund =
      status === 'refunded' ||
      refundStatus === 'completed' ||
      (status === 'approved' && isStripePaid) ||
      (status === 'approved' && isCancellationReq);

    if (shouldAutoStripeRefund) {
      if (order && isCancellationReq && ['pending', 'confirmed'].includes(order.status)) {
        const cancelRes = await cancelAndRefundOrder({
          order,
          actor: 'admin',
          reason: adminNote || ret.reason || `Approved cancellation ${ret.returnNumber}`,
          sendEmail: false,
        });
        ret.refundReference = cancelRes.refundReference || ret.refundReference;
        ret.status = cancelRes.refunded ? 'refunded' : 'approved';
        ret.refundStatus = cancelRes.refunded ? 'completed' : 'initiated';
        ret.statusHistory.push({
          status: ret.status,
          timestamp: new Date(),
          note: cancelRes.refunded
            ? adminNote || `Admin approved cancellation & Stripe refund (${ret.refundReference})`
            : adminNote || `Admin approved cancellation for ${order.orderNumber}`,
        });
      } else if (order) {
        const refundRes = await refundOrderPayment({
          order,
          actor: 'admin',
          amountPKR: ret.refundAmount || order.total,
          note: adminNote || `Stripe refund approved by Admin for Return ${ret.returnNumber}`,
        });
        ret.refundReference = refundRes.refundReference || ret.refundReference;
        if (!ret.refundReference && (status === 'refunded' || refundStatus === 'completed')) {
          ret.refundReference = `REF-${Date.now().toString().slice(-6)}`;
        }
        ret.status = 'refunded';
        ret.refundStatus = 'completed';
        ret.statusHistory.push({
          status: 'refunded',
          timestamp: new Date(),
          note: adminNote || `Admin approved & Stripe refund completed (${ret.refundReference || 'processed'})`,
        });
      } else {
        if (!ret.refundReference) {
          ret.refundReference = `REF-${Date.now().toString().slice(-6)}`;
        }
        ret.status = 'refunded';
        ret.refundStatus = 'completed';
        ret.statusHistory.push({
          status: 'refunded',
          timestamp: new Date(),
          note: adminNote || `Refund completed (${ret.refundReference})`,
        });
      }
    } else if (status === 'rejected') {
      ret.status = 'rejected';
      ret.refundStatus = refundStatus || 'failed';
      ret.statusHistory.push({
        status: 'rejected',
        timestamp: new Date(),
        note: adminNote || 'Return request rejected by Admin (no refund issued)',
      });
      if (order && order.status === 'return_requested') {
        order.status = 'delivered';
        order.statusHistory.push({
          status: 'delivered',
          timestamp: new Date(),
          note: adminNote || `Return ${ret.returnNumber} rejected; order restored to delivered`,
        });
        await order.save();
      }
    } else {
      if (status) {
        ret.status = status;
        ret.statusHistory.push({
          status,
          timestamp: new Date(),
          note: adminNote || `Status updated to ${status}`,
        });
      }
      if (refundStatus) {
        ret.refundStatus = refundStatus;
      }
      if (status === 'approved' && order && order.status === 'delivered') {
        order.status = 'return_requested';
        order.statusHistory.push({
          status: 'return_requested',
          timestamp: new Date(),
          note: `Return ${ret.returnNumber} approved by Admin`,
        });
        await order.save();
      }
    }

    await ret.save();

    let emailStatus = null;
    if (ret.customerEmail) {
      emailStatus = await sendReturnEmail({
        email: ret.customerEmail,
        customerName: ret.customerName || 'Customer',
        orderNumber: ret.orderNumber,
        returnNumber: ret.returnNumber,
        refundReference: ret.refundReference,
        refundAmount: ret.refundAmount,
        status: ret.status,
        adminNote: ret.adminNote,
      });
    }

    return NextResponse.json({ success: true, data: ret, emailStatus });
  } catch (error) {
    console.error('PUT /api/returns/[id] error:', error);
    return NextResponse.json({ success: false, error: 'Failed to update return' }, { status: 500 });
  }
}
