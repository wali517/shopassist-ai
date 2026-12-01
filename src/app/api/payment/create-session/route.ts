import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/mongodb';
import Order from '@/lib/models/Order';
import Product from '@/lib/models/Product';
import StoreSettings from '@/lib/models/StoreSettings';
import { auth } from '@/lib/auth';
import { createCardPaymentIntent } from '@/lib/stripe';
import { addDays } from 'date-fns';

function generateOrderNumber(): string {
  const year = new Date().getFullYear();
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `SA-${year}-${suffix}`;
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    await connectDB();

    const body = await request.json();
    const { items, shippingAddress, notes, couponCode } = body;

    if (!items || items.length === 0) {
      return NextResponse.json({ success: false, error: 'Cart is empty' }, { status: 400 });
    }
    if (!shippingAddress?.name || !shippingAddress?.email || !shippingAddress?.phone || !shippingAddress?.street || !shippingAddress?.city) {
      return NextResponse.json({ success: false, error: 'Please complete all shipping fields first' }, { status: 400 });
    }

    let subtotal = 0;
    const orderItems = [];

    for (const item of items) {
      const productId = String(item.product || item.productId || '');
      const product = mongoose.isValidObjectId(productId)
        ? await Product.findById(productId)
        : await Product.findOne({ $or: [{ slug: productId }, { sku: productId }] });
      if (!product) {
        return NextResponse.json({ success: false, error: `Product not found` }, { status: 400 });
      }
      if (product.stock < item.quantity) {
        return NextResponse.json({ success: false, error: `Insufficient stock for ${product.name}` }, { status: 400 });
      }
      subtotal += product.price * item.quantity;
      orderItems.push({
        product: product._id,
        name: product.name,
        image: product.images[0] || '',
        price: product.price,
        quantity: item.quantity,
        size: item.size || 'Standard',
        color: item.color || '',
        sku: product.sku,
      });
    }

    const settings = await StoreSettings.findOne({ key: 'global' }).lean();
    const threshold = settings?.freeShippingThreshold ?? 2000;
    const stdShipping = settings?.standardShippingCost ?? 200;
    const shippingCost = subtotal >= threshold ? 0 : stdShipping;
    const discount = couponCode?.toUpperCase() === 'WELCOME10' ? Math.round(subtotal * 0.1) : 0;
    const total = Math.max(0, subtotal + shippingCost - discount);

    let orderNumber = generateOrderNumber();
    while (await Order.exists({ orderNumber })) {
      orderNumber = generateOrderNumber();
    }

    const isCustomerSession =
      Boolean(session?.user?.id) &&
      (session?.user as { role?: string } | undefined)?.role !== 'admin';

    const order = await Order.create({
      orderNumber,
      user: isCustomerSession ? session?.user?.id : undefined,
      guestEmail: shippingAddress.email.toLowerCase(),
      guestName: shippingAddress.name,
      items: orderItems,
      shippingAddress,
      subtotal,
      shippingCost,
      discount,
      tax: 0,
      total,
      status: 'pending',
      paymentStatus: 'pending',
      paymentMethod: 'stripe',
      trackingNumber: `TCS-PK-${Math.floor(1000000 + Math.random() * 9000000)}`,
      trackingCarrier: 'TCS Express',
      trackingUrl: `/track-order?order=${orderNumber}`,
      notes,
      estimatedDelivery: addDays(new Date(), 5),
      statusHistory: [
        { status: 'pending', timestamp: new Date(), note: 'Stripe card payment initiated' },
      ],
    });

    const paymentIntent = await createCardPaymentIntent({
      amountPKR: total,
      orderNumber,
      orderId: order._id.toString(),
      customerEmail: shippingAddress.email,
      customerName: shippingAddress.name,
    });

    order.stripePaymentIntentId = paymentIntent.id;
    await order.save();

    return NextResponse.json({
      success: true,
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
      orderId: order._id.toString(),
      orderNumber,
      total,
    });
  } catch (error) {
    console.error('POST /api/payment/create-session error:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Failed to initialize Stripe payment' },
      { status: 500 }
    );
  }
}
