import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import connectDB from '@/lib/mongodb';
import User from '@/lib/models/User';
import Order from '@/lib/models/Order';
import Return from '@/lib/models/Return';
import { getAdminFromRequest } from '@/lib/adminAuth';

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

    const user = await User.findById(id).lean();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Customer not found' }, { status: 404 });
    }

    const [orders, returns] = await Promise.all([
      Order.find({ $or: [{ user: id }, { guestEmail: user.email }] }).sort({ createdAt: -1 }).lean(),
      Return.find({ $or: [{ user: id }, { customerEmail: user.email }] }).sort({ createdAt: -1 }).lean(),
    ]);

    return NextResponse.json({ success: true, data: { user, orders, returns } });
  } catch (error) {
    console.error('GET /api/users/[id] error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch customer' }, { status: 500 });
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
    const { isActive, newPassword, name, phone } = await request.json();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const update: Record<string, any> = {};
    if (isActive !== undefined) update.isActive = isActive;
    if (name !== undefined) update.name = name;
    if (phone !== undefined) update.phone = phone;
    if (newPassword && newPassword.length >= 6) {
      update.password = await bcrypt.hash(newPassword, 12);
    }

    const user = await User.findByIdAndUpdate(id, update, { new: true }).lean();
    if (!user) {
      return NextResponse.json({ success: false, error: 'User not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: user });
  } catch (error) {
    console.error('PUT /api/users/[id] error:', error);
    return NextResponse.json({ success: false, error: 'Failed to update user' }, { status: 500 });
  }
}
