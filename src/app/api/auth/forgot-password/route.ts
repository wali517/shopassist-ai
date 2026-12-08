import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import User from '@/lib/models/User';
import { sendPasswordResetEmail } from '@/lib/email';

export async function POST(request: NextRequest) {
  try {
    const { email } = await request.json();
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

    if (!normalizedEmail || !/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
      return NextResponse.json(
        { success: false, error: 'Please enter a valid email address.' },
        { status: 400 }
      );
    }

    await connectDB();
    const user = await User.findOne({ email: normalizedEmail });

    if (!user || user.isActive === false) {
      return NextResponse.json({
        success: true,
        message: 'If an account exists with that email, a password reset link has been sent to your inbox.',
      });
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpires = new Date(Date.now() + 60 * 60 * 1000);
    await user.save();

    // Use your configured site address, never the Origin header: a forged one would
    // send the reset token to someone else's website
    const origin = process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin;
    const resetUrl = `${origin.replace(/\/$/, '')}/auth/reset-password?token=${rawToken}`;

    const emailStatus = await sendPasswordResetEmail({
      email: user.email,
      name: user.name,
      resetUrl,
      role: user.role,
    });

    if (emailStatus.status === 'failed') {
      return NextResponse.json(
        {
          success: false,
          error: 'Could not deliver reset email right now. Please try again in a moment.',
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'A password reset link has been sent to your email inbox.',
    });
  } catch (error) {
    console.error('POST /api/auth/forgot-password error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to process password reset request.' },
      { status: 500 }
    );
  }
}
