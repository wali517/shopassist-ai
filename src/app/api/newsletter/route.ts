import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Newsletter from '@/lib/models/Newsletter';
import { sendNewsletterWelcomeEmail } from '@/lib/email';
import { buildUnsubscribeUrl } from '@/lib/unsubscribe';

export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const { email } = await request.json();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ success: false, error: 'Valid email is required' }, { status: 400 });
    }

    const normalized = email.toLowerCase().trim();
    // Returns the record as it was BEFORE this update, so we know if this is a new or returning subscriber
    const previous = await Newsletter.findOneAndUpdate(
      { email: normalized },
      { email: normalized, isActive: true },
      { upsert: true, new: false }
    );

    // Do not re-send to an address that is already subscribed: repeated mail to one inbox
    // (or a form abused to mail strangers) quickly sends your domain to the spam folder
    if (previous && previous.isActive) {
      return NextResponse.json({
        success: true,
        message: 'You are already subscribed to ShopAssist AI updates.',
        emailStatus: { status: 'skipped' },
      });
    }

    const emailStatus = await sendNewsletterWelcomeEmail({
      email: normalized,
      unsubscribeUrl: buildUnsubscribeUrl(normalized),
    });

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
