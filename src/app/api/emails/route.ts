import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import EmailLog from '@/lib/models/EmailLog';
import { getAdminFromRequest } from '@/lib/adminAuth';
import { processScheduledEmailRetries, sendStoreEmail, verifyAndSendTestEmail } from '@/lib/email';

export async function GET(request: NextRequest) {
  try {
    const admin = await getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    await connectDB();
    const logs = await EmailLog.find({}).select('-htmlPreview -__v').sort({ createdAt: -1 }).limit(200).lean();
    return NextResponse.json({ success: true, data: logs });
  } catch (error) {
    console.error('GET /api/emails error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch email logs' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    await connectDB();
    const body = await request.json();
    const { action, to, subject, message } = body || {};

    if (action === 'retry_due') {
      const summary = await processScheduledEmailRetries(20);
      return NextResponse.json({ success: true, data: summary });
    }

    if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(to).trim())) {
      return NextResponse.json({ success: false, error: 'Valid recipient email is required' }, { status: 400 });
    }

    if (action === 'test') {
      const result = await verifyAndSendTestEmail(String(to).trim());
      return NextResponse.json({
        success: result.ok,
        status: result.status,
        error: result.error,
      });
    }

    if (!subject || !message) {
      return NextResponse.json({ success: false, error: 'Subject and message are required' }, { status: 400 });
    }

    const emailRes = await sendStoreEmail({
      to: String(to).trim(),
      subject: String(subject).trim(),
      type: 'custom',
      title: String(subject).trim(),
      subtitle: 'Message from Customer Support',
      bodyHtml: `<div class="reply-box" style="white-space:pre-line;">${String(message).trim().replace(/</g, '&lt;').replace(/>/g, '&gt;')}</div>`,
    });

    return NextResponse.json({
      success: emailRes.status === 'sent',
      status: emailRes.status,
      error: emailRes.error,
    });
  } catch (error) {
    console.error('POST /api/emails error:', error);
    return NextResponse.json({ success: false, error: 'Failed to dispatch email' }, { status: 500 });
  }
}
