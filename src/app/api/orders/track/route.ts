import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import connectDB from '@/lib/mongodb';
import Order from '@/lib/models/Order';
import { auth } from '@/lib/auth';
import { getAdminFromRequest } from '@/lib/adminAuth';
import { sendOrderTrackingEmail } from '@/lib/email';
import { cancelAndRefundOrder, verifyOrderAccess } from '@/lib/orderLifecycle';

const TrackPatchSchema = z.object({
  orderNumber: z.string().trim().min(3),
  email: z.string().trim().email().optional().or(z.literal('')),
  action: z.enum(['update_address', 'cancel']),
  shippingAddress: z
    .object({
      street: z.string().trim().min(3).optional(),
      city: z.string().trim().min(2).optional(),
      province: z.string().trim().optional(),
      postalCode: z.string().trim().optional(),
    })
    .optional(),
  reason: z.string().trim().max(500).optional(),
});

export async function GET(request: NextRequest) {
  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const orderNumber = searchParams.get('order')?.trim();
    const email = searchParams.get('email')?.trim().toLowerCase();

    if (!orderNumber) {
      return NextResponse.json({ success: false, error: 'Order number is required' }, { status: 400 });
    }

    const [admin, session, order] = await Promise.all([
      getAdminFromRequest(request),
      auth(),
      Order.findOne({ orderNumber: new RegExp(`^${orderNumber.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') })
        .populate('items.product', 'name slug images')
        .lean(),
    ]);

    if (!order) {
      return NextResponse.json({ success: false, error: `Order ${orderNumber} not found` }, { status: 404 });
    }

    const access = verifyOrderAccess({
      order,
      isAdmin: Boolean(admin),
      sessionUserId: session?.user?.id,
      sessionUserEmail: session?.user?.email,
      providedEmail: email,
    });

    if (!access.allowed) {
      return NextResponse.json(
        {
          success: false,
          requiresVerification: access.reason === 'unauthenticated',
          error:
            access.reason === 'unauthenticated'
              ? 'Please sign in or enter the checkout email address associated with this order.'
              : 'You are not authorized to view this order.',
        },
        { status: access.reason === 'unauthenticated' ? 401 : 403 }
      );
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
    const rawBody = await request.json();
    const parsed = TrackPatchSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: 'Invalid order update payload' }, { status: 400 });
    }

    const { orderNumber, email, action, shippingAddress, reason } = parsed.data;
    const [admin, session, order] = await Promise.all([
      getAdminFromRequest(request),
      auth(),
      Order.findOne({ orderNumber: new RegExp(`^${orderNumber.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }),
    ]);

    if (!order) {
      return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
    }

    const access = verifyOrderAccess({
      order,
      isAdmin: Boolean(admin),
      sessionUserId: session?.user?.id,
      sessionUserEmail: session?.user?.email,
      providedEmail: email,
    });

    if (!access.allowed) {
      return NextResponse.json(
        {
          success: false,
          error:
            access.reason === 'unauthenticated'
              ? 'Please sign in or verify your checkout email to modify this order.'
              : 'You are not authorized to modify this order.',
        },
        { status: access.reason === 'unauthenticated' ? 401 : 403 }
      );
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

      const cancelRes = await cancelAndRefundOrder({
        order,
        actor: 'customer',
        reason: reason || 'Cancelled by customer via Order Tracking',
        sendEmail: true,
      });

      return NextResponse.json({
        success: true,
        refunded: cancelRes.refunded,
        refundReference: cancelRes.refundReference,
        data: cancelRes.order,
        emailStatus: cancelRes.emailStatus,
      });
    }

    return NextResponse.json({ success: false, error: 'Unsupported action' }, { status: 400 });
  } catch (error) {
    console.error('PATCH /api/orders/track error:', error);
    return NextResponse.json({ success: false, error: 'Failed to update order' }, { status: 500 });
  }
}
