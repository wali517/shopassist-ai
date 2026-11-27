import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Cart from '@/lib/models/Cart';
import Product from '@/lib/models/Product';
import { auth } from '@/lib/auth';

interface AuthSessionLike {
  user?: { id?: string; email?: string | null; role?: string };
}

function getCartIdentifier(session: AuthSessionLike | null, request: NextRequest) {
  if (session?.user?.id) {
    return { user: session.user.id };
  }
  const sessionId = request.headers.get('x-session-id') || request.cookies.get('cart_session')?.value;
  if (sessionId) {
    return { sessionId };
  }
  return null;
}

export async function GET(request: NextRequest) {
  try {
    const session = (await auth()) as AuthSessionLike | null;
    await connectDB();

    const identifier = getCartIdentifier(session, request);
    if (!identifier) {
      return NextResponse.json({ success: true, data: { items: [], total: 0 } });
    }

    const cart = await Cart.findOne(identifier)
      .populate('items.product', 'name slug images price stock isActive')
      .lean();

    if (!cart) {
      return NextResponse.json({ success: true, data: { items: [], total: 0 } });
    }

    const total = cart.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    return NextResponse.json({ success: true, data: { ...cart, total } });
  } catch (error) {
    console.error('GET /api/cart error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch cart' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = (await auth()) as AuthSessionLike | null;
    await connectDB();

    const body = await request.json();
    const { productId, quantity = 1, size, color } = body;

    if (!productId) {
      return NextResponse.json({ success: false, error: 'Product ID is required' }, { status: 400 });
    }

    const product = await Product.findById(productId);
    if (!product || !product.isActive) {
      return NextResponse.json({ success: false, error: 'Product not found or unavailable' }, { status: 404 });
    }

    if (product.stock < quantity) {
      return NextResponse.json(
        { success: false, error: `Only ${product.stock} items in stock` },
        { status: 400 }
      );
    }

    const identifier = getCartIdentifier(session, request);
    const cartQuery = identifier || { sessionId: `guest_${Date.now()}` };

    let cart = await Cart.findOne(cartQuery);
    if (!cart) {
      cart = new Cart({ ...cartQuery, items: [] });
    }

    const existingIdx = cart.items.findIndex(
      (item) =>
        item.product.toString() === productId &&
        (item.size || '') === (size || '') &&
        (item.color || '') === (color || '')
    );

    if (existingIdx > -1) {
      cart.items[existingIdx].quantity += quantity;
    } else {
      cart.items.push({
        product: product._id,
        name: product.name,
        image: product.images[0] || '',
        price: product.price,
        quantity,
        size,
        color,
        sku: product.sku,
      });
    }

    await cart.save();
    await cart.populate('items.product', 'name slug images price stock');

    return NextResponse.json({ success: true, data: cart }, { status: 201 });
  } catch (error) {
    console.error('POST /api/cart error:', error);
    return NextResponse.json({ success: false, error: 'Failed to add item to cart' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = (await auth()) as AuthSessionLike | null;
    await connectDB();

    const body = await request.json();
    const { itemId, quantity } = body;

    if (!itemId || quantity === undefined) {
      return NextResponse.json({ success: false, error: 'itemId and quantity are required' }, { status: 400 });
    }

    const identifier = getCartIdentifier(session, request);
    if (!identifier) {
      return NextResponse.json({ success: false, error: 'Cart not found' }, { status: 404 });
    }

    const cart = await Cart.findOne(identifier);
    if (!cart) {
      return NextResponse.json({ success: false, error: 'Cart not found' }, { status: 404 });
    }

    const itemIdx = cart.items.findIndex((item) => item._id?.toString() === itemId);
    if (itemIdx === -1) {
      return NextResponse.json({ success: false, error: 'Item not found in cart' }, { status: 404 });
    }

    if (quantity <= 0) {
      cart.items.splice(itemIdx, 1);
    } else {
      cart.items[itemIdx].quantity = quantity;
    }

    await cart.save();
    await cart.populate('items.product', 'name slug images price stock');

    return NextResponse.json({ success: true, data: cart });
  } catch (error) {
    console.error('PUT /api/cart error:', error);
    return NextResponse.json({ success: false, error: 'Failed to update cart' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = (await auth()) as AuthSessionLike | null;
    await connectDB();

    const { searchParams } = new URL(request.url);
    const itemId = searchParams.get('itemId');

    const identifier = getCartIdentifier(session, request);
    if (!identifier) {
      return NextResponse.json({ success: false, error: 'Cart not found' }, { status: 404 });
    }

    const cart = await Cart.findOne(identifier);
    if (!cart) {
      return NextResponse.json({ success: false, error: 'Cart not found' }, { status: 404 });
    }

    if (itemId) {
      cart.items = cart.items.filter((item) => item._id?.toString() !== itemId);
      await cart.save();
      return NextResponse.json({ success: true, message: 'Item removed from cart', data: cart });
    } else {
      await Cart.findOneAndDelete(identifier);
      return NextResponse.json({ success: true, message: 'Cart cleared' });
    }
  } catch (error) {
    console.error('DELETE /api/cart error:', error);
    return NextResponse.json({ success: false, error: 'Failed to update cart' }, { status: 500 });
  }
}
