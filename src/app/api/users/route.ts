import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import User from '@/lib/models/User';
import Order from '@/lib/models/Order';
import { getAdminFromRequest } from '@/lib/adminAuth';
import { ensureSeeded } from '@/lib/seed';
import { sendWelcomeEmail } from '@/lib/email';

export async function GET(request: NextRequest) {
  try {
    const admin = await getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    await connectDB();
    await ensureSeeded();

    const users = await User.find({ role: 'customer' }).sort({ createdAt: -1 }).lean();
    const orderStats = await Order.aggregate([
      { $match: { user: { $exists: true, $ne: null } } },
      { $group: { _id: '$user', orderCount: { $sum: 1 }, totalSpent: { $sum: '$total' } } },
    ]);
    const statsMap = new Map(orderStats.map((o) => [o._id.toString(), o]));

    const enriched = users.map((u) => {
      const st = statsMap.get(u._id.toString());
      return {
        ...u,
        orderCount: st?.orderCount || 0,
        totalSpent: st?.totalSpent || 0,
      };
    });

    return NextResponse.json({ success: true, data: enriched });
  } catch (error) {
    console.error('GET /api/users error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch users' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const { name, email, password, phone } = await request.json();

    if (!name || !email || !password) {
      return NextResponse.json({ success: false, error: 'Name, email and password are required' }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json({ success: false, error: 'Password must be at least 6 characters' }, { status: 400 });
    }

    const exists = await User.findOne({ email: email.toLowerCase().trim() });
    if (exists) {
      return NextResponse.json({ success: false, error: 'An account with this email already exists' }, { status: 409 });
    }

    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password,
      phone: phone || '',
      role: 'customer',
      isActive: true,
    });

    const emailStatus = await sendWelcomeEmail({
      email: user.email,
      name: user.name,
    });

    return NextResponse.json(
      {
        success: true,
        data: { id: user._id.toString(), name: user.name, email: user.email, role: user.role },
        emailStatus,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /api/users error:', error);
    return NextResponse.json({ success: false, error: 'Failed to register user' }, { status: 500 });
  }
}
