import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Newsletter from '@/lib/models/Newsletter';
import { verifyUnsubscribe } from '@/lib/unsubscribe';

function esc(v: string) {
  return v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function page(title: string, body: string, status = 200) {
  return new NextResponse(
    `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title></head>
<body style="font-family:Arial,sans-serif;background:#f6f6f8;margin:0;padding:48px 16px;color:#222">
<div style="max-width:480px;margin:0 auto;background:#fff;border:1px solid #e5e5e5;padding:32px;text-align:center">
<h1 style="font-size:20px;margin:0 0 12px">${esc(title)}</h1>${body}</div></body></html>`,
    { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }
  );
}

// Opening the link only shows a confirm button, so mail scanners that pre-open links cannot unsubscribe people
export async function GET(request: NextRequest) {
  const email = (request.nextUrl.searchParams.get('email') || '').trim().toLowerCase();
  const token = request.nextUrl.searchParams.get('token') || '';
  if (!email || !verifyUnsubscribe(email, token)) {
    return page('Invalid link', '<p>This unsubscribe link is not valid.</p>', 400);
  }
  return page(
    'Unsubscribe',
    `<p>Stop sending updates to <strong>${esc(email)}</strong>?</p>
<form method="POST" action="/api/newsletter/unsubscribe?email=${encodeURIComponent(email)}&token=${encodeURIComponent(token)}">
<button type="submit" style="background:#222;color:#fff;border:0;padding:12px 28px;border-radius:8px;font-weight:600;cursor:pointer">Confirm unsubscribe</button></form>`
  );
}

// Also the target of the one-click "List-Unsubscribe-Post" button in Gmail / Outlook / Yahoo
export async function POST(request: NextRequest) {
  try {
    const email = (request.nextUrl.searchParams.get('email') || '').trim().toLowerCase();
    const token = request.nextUrl.searchParams.get('token') || '';
    if (!email || !verifyUnsubscribe(email, token)) {
      return page('Invalid link', '<p>This unsubscribe link is not valid.</p>', 400);
    }
    await connectDB();
    await Newsletter.updateOne({ email }, { isActive: false });
    return page('You are unsubscribed', `<p><strong>${esc(email)}</strong> will no longer receive our updates.</p>`);
  } catch (error) {
    console.error('POST /api/newsletter/unsubscribe error:', error);
    return page('Something went wrong', '<p>Please try again later.</p>', 500);
  }
}
