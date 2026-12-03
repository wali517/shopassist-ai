import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import User from '@/lib/models/User';
import { signAdminToken } from '@/lib/adminAuth';
import { shouldUseSecureCookies } from '@/lib/auth';
import { ensureSeeded } from '@/lib/seed';

export async function POST(request: NextRequest) {
  try {
    await connectDB();
    await ensureSeeded();

    const { email, password } = await request.json();
    if (!email || !password) {
      return NextResponse.json(
        { success: false, error: 'Email and password are required.' },
        { status: 400 }
      );
    }

    const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select('+password');
    if (!user || user.isActive === false) {
      return NextResponse.json(
        { success: false, error: 'Invalid email or password.' },
        { status: 401 }
      );
    }

    const isValid = await user.comparePassword(String(password));
    if (!isValid) {
      return NextResponse.json(
        { success: false, error: 'Invalid email or password.' },
        { status: 401 }
      );
    }

    const payload = {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
      role: user.role,
    };

    const isAdmin = user.role === 'admin';
    const response = NextResponse.json({
      success: true,
      role: user.role,
      redirectTo: isAdmin ? '/admin/dashboard' : '/account',
      user: payload,
    });

    if (isAdmin) {
      const token = signAdminToken(payload);
      response.cookies.set('admin_token', token, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: shouldUseSecureCookies(),
      });
    } else {
      response.cookies.delete('admin_token');
    }

    return response;
  } catch (error) {
    console.error('POST /api/auth/unified error:', error);
    return NextResponse.json(
      { success: false, error: 'Authentication failed. Please try again.' },
      { status: 500 }
    );
  }
}
