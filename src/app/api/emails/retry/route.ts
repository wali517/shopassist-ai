import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import { getAdminFromRequest } from '@/lib/adminAuth';
import { processScheduledEmailRetries } from '@/lib/email';

async function isAuthorizedRetryCaller(request: NextRequest): Promise<boolean> {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get('authorization');
  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    return true;
  }
  const admin = await getAdminFromRequest(request);
  return Boolean(admin);
}

export async function GET(request: NextRequest) {
  try {
    if (!(await isAuthorizedRetryCaller(request))) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    await connectDB();
    const summary = await processScheduledEmailRetries(20);
    return NextResponse.json({ success: true, data: summary });
  } catch (error) {
    console.error('GET /api/emails/retry error:', error);
    return NextResponse.json({ success: false, error: 'Failed to process email retries' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  return GET(request);
}
