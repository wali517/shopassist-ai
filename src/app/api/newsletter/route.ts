import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Newsletter from '@/lib/models/Newsletter';
import { sendNewsletterWelcomeEmail } from '@/lib/email';

export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const { email } = await request.json();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ success: false, error: 'Valid email is required' }, { status: 400 });
    }

    const normalized = email.toLowerCase().trim();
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
