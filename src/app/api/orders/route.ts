import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/mongodb';
import Order from '@/lib/models/Order';
import Product from '@/lib/models/Product';
import StoreSettings from '@/lib/models/StoreSettings';
import { auth } from '@/lib/auth';
import { getAdminFromRequest } from '@/lib/adminAuth';
import { sendOrderConfirmationEmail } from '@/lib/email';
import { ensureSeeded } from '@/lib/seed';
import { addDays } from 'date-fns';

function generateOrderNumber(): string {
  const year = new Date().getFullYear();
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `SA-${year}-${suffix}`;
}

export async function GET(request: NextRequest) {
  try {
    await connectDB();
    await ensureSeeded();

    const admin = await getAdminFromRequest(request);
    const session = await auth();

    if (!admin && !session) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(500, Math.max(1, parseInt(searchParams.get('limit') || '20', 10) || 20));
    const status = searchParams.get('status');
    const search = searchParams.get('search');
    const userId = searchParams.get('userId');

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const filter: Record<string, any> = {};

    if (admin) {
      if (userId) filter.user = userId;
      if (status && status !== 'all') filter.status = status;
      if (search) {
        const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        filter.$or = [{ orderNumber: regex }, { guestEmail: regex }, { guestName: regex }, { 'shippingAddress.name': regex }];
      }
    } else if (session?.user) {
      filter.$or = [{ user: session.user.id }, { guestEmail: session.user.email?.toLowerCase() }];
      if (status && status !== 'all') filter.status = status;
    }

    const skip = (page - 1) * limit;

    const [orders, total] = await Promise.all([
      Order.find(filter)
        .select('-statusHistory -notes -__v')
        .populate('user', 'name email')
        .populate('items.product', 'name slug images')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Order.countDocuments(filter),
    ]);

    return NextResponse.json({
      success: true,
      data: orders,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('GET /api/orders error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch orders' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    await connectDB();

    const body = await request.json();
    const { items, shippingAddress, paymentMethod = 'cod', notes, couponCode } = body;

    if (!items || items.length === 0) {
      return NextResponse.json({ success: false, error: 'Order must have at least one item' }, { status: 400 });
    }

    if (!shippingAddress || !shippingAddress.name || !shippingAddress.phone || !shippingAddress.street || !shippingAddress.city) {
      return NextResponse.json({ success: false, error: 'Complete shipping address is required' }, { status: 400 });
    }

    let subtotal = 0;
    const orderItems = [];

    for (const item of items) {
      const productId = String(item.product || item.productId || '');
      const product = mongoose.isValidObjectId(productId)
        ? await Product.findById(productId)
        : await Product.findOne({ $or: [{ slug: productId }, { sku: productId }] });
      if (!product) {
        return NextResponse.json({ success: false, error: `Product ${productId} not found` }, { status: 400 });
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
    const tax = 0;
    const total = Math.max(0, subtotal + shippingCost + tax - discount);

    let orderNumber = generateOrderNumber();
    while (await Order.exists({ orderNumber })) {
      orderNumber = generateOrderNumber();
    }

    const estimatedDelivery = addDays(new Date(), 5);
    const trackingNumber = `TCS-PK-${Math.floor(1000000 + Math.random() * 9000000)}`;
    const isCustomerSession =
      Boolean(session?.user?.id) &&
      (session?.user as { role?: string } | undefined)?.role !== 'admin';
    const customerEmail =
      shippingAddress.email || (isCustomerSession ? session?.user?.email || '' : '');

    const order = await Order.create({
      orderNumber,
      user: isCustomerSession ? session?.user?.id : undefined,
      guestEmail: customerEmail || undefined,
      guestName: shippingAddress.name,
      items: orderItems,
      shippingAddress,
      subtotal,
      shippingCost,
      discount,
      tax,
      total,
      status: paymentMethod === 'cod' ? 'confirmed' : 'pending',
      paymentStatus: 'pending',
      paymentMethod,
      trackingNumber,
      trackingCarrier: 'TCS Express',
      trackingUrl: `/track-order?order=${orderNumber}`,
      notes,
      estimatedDelivery,
      statusHistory: [
        {
          status: paymentMethod === 'cod' ? 'confirmed' : 'pending',
          timestamp: new Date(),
          note: paymentMethod === 'cod' ? 'Order placed via Cash on Delivery' : 'Order created awaiting payment confirmation',
        },
      ],
    });

    if (paymentMethod === 'cod') {
      for (const item of orderItems) {
        await Product.findByIdAndUpdate(item.product, {
          $inc: { stock: -item.quantity, soldCount: item.quantity },
        });
      }
      if (customerEmail) {
        await sendOrderConfirmationEmail({
          orderNumber,
          email: customerEmail,
          customerName: shippingAddress.name,
          total,
          items: orderItems,
          estimatedDelivery,
        });
      }
    }

    return NextResponse.json({ success: true, data: order }, { status: 201 });
  } catch (error) {
    console.error('POST /api/orders error:', error);
    return NextResponse.json({ success: false, error: 'Failed to create order' }, { status: 500 });
  }
}
