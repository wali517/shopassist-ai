import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Newsletter from '@/lib/models/Newsletter';
import { sendNewsletterWelcomeEmail } from '@/lib/email';
import { verifyUnsubscribeToken } from '@/lib/emailHelpers';

function getUnsubscribeSecret(): string {
  return (
    process.env.AUTH_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    'shopassist-ai-super-secret-nextauth-key-2026'
  );
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const email = searchParams.get('email')?.trim().toLowerCase() || '';
    const token = searchParams.get('unsubscribe')?.trim() || '';

    if (!email || !token || !verifyUnsubscribeToken(email, token, getUnsubscribeSecret())) {
      return new NextResponse(
        '<html><body style="font-family:Arial,sans-serif;padding:40px;text-align:center;"><h2>Invalid Unsubscribe Link</h2><p>This unsubscribe link is invalid or incomplete.</p></body></html>',
        { status: 400, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
      );
    }

    await connectDB();
    await Newsletter.findOneAndUpdate({ email }, { isActive: false });

    return new NextResponse(
      `<html><body style="font-family:Arial,sans-serif;padding:40px;text-align:center;"><h2>Unsubscribed</h2><p>${email} has been unsubscribed from marketing updates.</p></body></html>`,
      { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    );
  } catch (error) {
    console.error('GET /api/newsletter error:', error);
    return NextResponse.json({ success: false, error: 'Failed to process unsubscribe' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const { email, action } = await request.json();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ success: false, error: 'Valid email is required' }, { status: 400 });
    }

    const normalized = email.toLowerCase().trim();
    if (action === 'unsubscribe') {
      await Newsletter.findOneAndUpdate({ email: normalized }, { isActive: false });
      return NextResponse.json({
        success: true,
        message: 'You have been unsubscribed from newsletter updates.',
      });
    }

    await Newsletter.findOneAndUpdate(
      { email: normalized },
      { email: normalized, isActive: true },
      { upsert: true }
    );

    const emailStatus = await sendNewsletterWelcomeEmail({ email: normalized });

    return NextResponse.json({
      success: true,
      message:
        emailStatus.status === 'sent'
          ? 'Subscribed! Confirmation email sent to your inbox.'
          : 'Subscribed successfully to ShopAssist AI updates.',
      emailStatus,
    });
  } catch (error) {
    console.error('POST /api/newsletter error:', error);
    return NextResponse.json({ success: false, error: 'Failed to subscribe' }, { status: 500 });
  }
}
