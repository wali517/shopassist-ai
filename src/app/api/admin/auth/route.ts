import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import User from '@/lib/models/User';
import { signAdminToken, getAdminFromRequest } from '@/lib/adminAuth';
import { shouldUseSecureCookies } from '@/lib/auth';
import { ensureSeeded } from '@/lib/seed';

export async function GET(request: NextRequest) {
  const admin = await getAdminFromRequest(request);
  if (!admin) {
    const optional = request.nextUrl.searchParams.get('optional') === '1';
    return NextResponse.json(
      { authenticated: false, user: null },
      { status: optional ? 200 : 401 }
    );
  }
  return NextResponse.json({ authenticated: true, user: admin });
}

export async function POST(request: NextRequest) {
  try {
    await connectDB();
    await ensureSeeded();

    const { email, password } = await request.json();
    if (!email || !password) {
      return NextResponse.json({ success: false, error: 'Email and password are required' }, { status: 400 });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim(), role: 'admin' }).select('+password');
    if (!user) {
      return NextResponse.json({ success: false, error: 'Invalid admin credentials' }, { status: 401 });
    }

    const isValid = await user.comparePassword(password);
    if (!isValid) {
      return NextResponse.json({ success: false, error: 'Invalid admin credentials' }, { status: 401 });
    }

    const payload = {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
      role: user.role,
    };
    const token = signAdminToken(payload);

    const response = NextResponse.json({
      success: true,
      token,
      user: payload,
    });

    response.cookies.set('admin_token', token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      secure: shouldUseSecureCookies(),
    });

    return response;
  } catch (error) {
    console.error('POST /api/admin/auth error:', error);
    return NextResponse.json({ success: false, error: 'Authentication failed' }, { status: 500 });
  }
}

export async function DELETE() {
  const response = NextResponse.json({ success: true });
  response.cookies.delete('admin_token');
  return response;
}
