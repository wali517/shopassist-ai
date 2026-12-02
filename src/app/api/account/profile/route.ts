import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import connectDB from '@/lib/mongodb';
import User from '@/lib/models/User';
import { auth } from '@/lib/auth';
import { sendAccountSecurityEmail } from '@/lib/email';

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    await connectDB();
    const user = await User.findById(session.user.id).lean();
    if (!user) {
      return NextResponse.json({ success: false, error: 'User not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: user });
  } catch (error) {
    console.error('GET /api/account/profile error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch profile' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    await connectDB();
    const body = await request.json();
    const { name, email, phone, currentPassword, newPassword, addresses } = body;

    const user = await User.findById(session.user.id).select('+password');
    if (!user) {
      return NextResponse.json({ success: false, error: 'User not found' }, { status: 404 });
    }

    if (email !== undefined) {
      const nextEmail = String(email).trim().toLowerCase();
      if (!/^\S+@\S+\.\S+$/.test(nextEmail)) {
        return NextResponse.json({ success: false, error: 'Please enter a valid email address' }, { status: 400 });
      }
      if (nextEmail !== user.email) {
        const exists = await User.exists({ email: nextEmail, _id: { $ne: user._id } });
        if (exists) {
          return NextResponse.json({ success: false, error: 'That email address is already in use' }, { status: 400 });
        }
        user.email = nextEmail;
      }
    }

    if (newPassword) {
      if (!currentPassword) {
        return NextResponse.json({ success: false, error: 'Current password is required' }, { status: 400 });
      }
      const matches = await bcrypt.compare(currentPassword, user.password);
      if (!matches) {
        return NextResponse.json({ success: false, error: 'Current password is incorrect' }, { status: 400 });
      }
      if (newPassword.length < 6) {
        return NextResponse.json({ success: false, error: 'New password must be at least 6 characters' }, { status: 400 });
      }
      user.password = newPassword;
    }

    if (name !== undefined) user.name = name;
    if (phone !== undefined) user.phone = phone;
    if (addresses !== undefined) user.addresses = addresses;

    await user.save();

    if (user.email) {
      await sendAccountSecurityEmail({
        email: user.email,
        name: user.name,
        summary: newPassword
          ? 'Your ShopAssist AI account password was updated.'
          : 'Your account profile or saved address book was updated.',
      });
    }

    const safeUser = await User.findById(user._id).lean();
    return NextResponse.json({ success: true, data: safeUser });
  } catch (error) {
    console.error('PUT /api/account/profile error:', error);
    return NextResponse.json({ success: false, error: 'Failed to update profile' }, { status: 500 });
  }
}
