import nodemailer from 'nodemailer';
import connectDB from '@/lib/mongodb';
import EmailLog, { IEmailLog } from '@/lib/models/EmailLog';
import StoreSettings from '@/lib/models/StoreSettings';

export type StoreEmailType = IEmailLog['type'];

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getEmailDomain(email?: string | null): string {
  const clean = (email || '').trim().toLowerCase();
  const at = clean.lastIndexOf('@');
  return at !== -1 ? clean.slice(at + 1) : '';
}

function resolvePublicAppUrl(): string {
  const configured = (process.env.NEXT_PUBLIC_APP_URL || '').trim().replace(/\/$/, '');
  if (configured && !/localhost|127\.0\.0\.1/i.test(configured)) {
    return configured;
  }
  const vercelUrl = (process.env.VERCEL_URL || '').trim().replace(/^https?:\/\//i, '').replace(/\/$/, '');
  if (vercelUrl) {
    return `https://${vercelUrl}`;
  }
  return configured || 'http://localhost:3000';
}

function htmlToPlainText(params: {
  title: string;
  subtitle: string;
  bodyHtml: string;
  storeName: string;
  supportEmail: string;
  supportPhone: string;
}): string {
  const bodyText = params.bodyHtml
    .replace(/<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, '$2 ($1)')
    .replace(/<\/(?:p|div|tr|h[1-6]|li)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<td[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return [
    params.storeName,
    '='.repeat(params.storeName.length),
    '',
    params.title,
    params.subtitle,
    '',
    bodyText,
    '',
    '---',
    `${params.storeName} Customer Care | ${params.supportEmail} | ${params.supportPhone}`,
  ]
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n');
}

function cleanSmtpValue(val?: string | null, placeholders: string[] = []): string {
  const trimmed = (val || '').trim();
  if (!trimmed) return '';
  if (placeholders.some((p) => trimmed.toLowerCase() === p.toLowerCase())) return '';
  return trimmed;
}

function isRealRecipient(email?: string | null): boolean {
  if (!email) return false;
  const trimmed = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return false;
  return !['guest@shopassist.ai', 'guest@shopassistai.com', 'customer@shopassist.ai'].includes(trimmed);
}

export async function resolveSmtpConfig() {
  await connectDB();
  const settings = await StoreSettings.findOne({ key: 'global' }).lean();

  const smtpHost =
    cleanSmtpValue(settings?.smtpHost) ||
    cleanSmtpValue(process.env.EMAIL_HOST) ||
    'smtp.gmail.com';
  const smtpPort = settings?.smtpPort || Number(process.env.EMAIL_PORT || 587);
  const smtpUser =
    cleanSmtpValue(settings?.smtpUser, ['your-email@gmail.com']) ||
    cleanSmtpValue(process.env.EMAIL_USER, ['your-email@gmail.com']);
  const smtpPassRaw =
    cleanSmtpValue(settings?.smtpPass, ['your-app-password', 'your-smtp-pass']) ||
    cleanSmtpValue(process.env.EMAIL_PASS, ['your-app-password', 'your-smtp-pass']);
  const smtpPass = smtpHost.toLowerCase().includes('gmail')
    ? smtpPassRaw.replace(/\s+/g, '')
    : smtpPassRaw;
  const smtpFrom =
    cleanSmtpValue(settings?.smtpFrom) ||
    cleanSmtpValue(process.env.EMAIL_FROM) ||
    smtpUser ||
    'wecare@shopassistai.com';

  return {
    smtpHost,
    smtpPort,
    smtpUser,
    smtpPass,
    smtpFrom,
    storeName: settings?.storeName || 'ShopAssist AI',
    supportEmail: settings?.supportEmail || 'wecare@shopassistai.com',
    supportPhone: settings?.supportPhone || '+1 (212) 555-0194',
    isReady: Boolean(smtpUser && smtpPass),
  };
}

function wrapEmailHtml(params: {
  title: string;
  subtitle: string;
  bodyHtml: string;
  storeName: string;
  supportEmail: string;
  supportPhone: string;
}): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(params.title)}</title>
<style>
  body { font-family: Arial, Helvetica, sans-serif; margin: 0; padding: 0; background: #f6f6f8; color: #222222; }
  .container { max-width: 600px; margin: 24px auto; background: #ffffff; border: 1px solid #e5e5e5; }
  .header { background: #111111; color: #ffffff; padding: 24px 32px; text-align: center; }
  .brand { font-size: 18px; font-weight: 700; letter-spacing: 0.18em; text-transform: uppercase; margin: 0; }
  .content { padding: 28px 32px; line-height: 1.6; font-size: 14px; color: #222222; }
  .title { font-size: 19px; font-weight: 600; margin: 0 0 8px; color: #111111; }
  .subtitle { color: #555555; margin: 0 0 20px; font-size: 13px; }
  .box { background: #f9f9f9; border: 1px solid #e5e5e5; padding: 16px 20px; margin: 18px 0; }
  .reply-box { background: #ffffff; border-left: 3px solid #111111; padding: 12px 16px; margin: 14px 0; }
  .btn { display: inline-block; background: #111111; color: #ffffff !important; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: 600; font-size: 13px; margin-top: 14px; }
  .footer { background: #f6f6f8; padding: 18px 32px; text-align: center; font-size: 12px; color: #666666; border-top: 1px solid #e5e5e5; }
</style>
</head>
<body style="font-family:Arial,Helvetica,sans-serif;margin:0;padding:0;background:#f6f6f8;color:#222222;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(params.subtitle)}</div>
<div class="container" style="max-width:600px;margin:24px auto;background:#ffffff;border:1px solid #e5e5e5;">
  <div class="header" style="background:#111111;color:#ffffff;padding:24px 32px;text-align:center;">
    <p class="brand" style="font-size:18px;font-weight:700;letter-spacing:0.18em;text-transform:uppercase;margin:0;">${escapeHtml(params.storeName.toUpperCase())}</p>
  </div>
  <div class="content" style="padding:28px 32px;line-height:1.6;font-size:14px;color:#222222;">
    <h1 class="title" style="font-size:19px;font-weight:600;margin:0 0 8px;color:#111111;">${escapeHtml(params.title)}</h1>
    <p class="subtitle" style="color:#555555;margin:0 0 20px;font-size:13px;">${escapeHtml(params.subtitle)}</p>
    ${params.bodyHtml}
  </div>
  <div class="footer" style="background:#f6f6f8;padding:18px 32px;text-align:center;font-size:12px;color:#666666;border-top:1px solid #e5e5e5;">
    <p style="margin:0 0 6px;">${escapeHtml(params.storeName)} Customer Care &middot; ${escapeHtml(params.supportEmail)} &middot; ${escapeHtml(params.supportPhone)}</p>
    <p style="margin:0;">&copy; ${new Date().getFullYear()} ${escapeHtml(params.storeName)}. All rights reserved.</p>
  </div>
</div>
</body>
</html>`;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function sendStoreEmail(params: {
  to: string;
  subject: string;
  type: StoreEmailType;
  title: string;
  subtitle: string;
  bodyHtml: string;
  orderNumber?: string;
  referenceNumber?: string;
}) {
  const cfg = await resolveSmtpConfig();
  const isGmailRelay =
    cfg.smtpHost.toLowerCase().includes('gmail') ||
    ['gmail.com', 'googlemail.com'].includes(getEmailDomain(cfg.smtpUser));
  const sameDomainAsAuth =
    Boolean(cfg.smtpFrom) && getEmailDomain(cfg.smtpFrom) === getEmailDomain(cfg.smtpUser);
  const effectiveSenderEmail = isGmailRelay
    ? cfg.smtpUser
    : sameDomainAsAuth
      ? cfg.smtpFrom
      : cfg.smtpUser || cfg.smtpFrom;
  const effectiveReplyTo = sameDomainAsAuth ? cfg.smtpFrom : effectiveSenderEmail;
  const safeStoreName = cfg.storeName.replace(/"/g, '');
  const html = wrapEmailHtml({
    title: params.title,
    subtitle: params.subtitle,
    bodyHtml: params.bodyHtml,
    storeName: cfg.storeName,
    supportEmail: effectiveReplyTo || cfg.supportEmail,
    supportPhone: cfg.supportPhone,
  });
  const text = htmlToPlainText({
    title: params.title,
    subtitle: params.subtitle,
    bodyHtml: params.bodyHtml,
    storeName: cfg.storeName,
    supportEmail: effectiveReplyTo || cfg.supportEmail,
    supportPhone: cfg.supportPhone,
  });

  let status: 'sent' | 'simulated' | 'failed' = 'simulated';
  let errorMsg: string | undefined;

  if (!isRealRecipient(params.to)) {
    errorMsg = 'Skipped delivery for placeholder recipient address';
  } else if (cfg.isReady) {
    const transporter = nodemailer.createTransport({
      host: cfg.smtpHost,
      port: cfg.smtpPort,
      secure: cfg.smtpPort === 465,
      auth: { user: cfg.smtpUser, pass: cfg.smtpPass },
    });

    const fromAddress = `"${safeStoreName}" <${effectiveSenderEmail}>`;
    const mailHeaders: Record<string, string> =
      params.type === 'newsletter'
        ? {
            Precedence: 'bulk',
            'List-Unsubscribe': `<mailto:${effectiveReplyTo}?subject=Unsubscribe>`,
          }
        : {
            'X-Auto-Response-Suppress': 'OOF, AutoReply',
          };

    const maxAttempts = 3;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        await transporter.sendMail({
          from: fromAddress,
          replyTo: effectiveReplyTo,
          to: params.to.trim(),
          subject: params.subject,
          text,
          html,
          headers: mailHeaders,
        });
        status = 'sent';
        errorMsg = undefined;
        break;
      } catch (err) {
        status = 'failed';
        errorMsg = err instanceof Error ? err.message : 'SMTP delivery failed';
        console.error(`SMTP attempt ${attempt}/${maxAttempts} failed:`, errorMsg);
        if (attempt < maxAttempts) {
          await sleep(attempt * 1200);
        }
      }
    }
  } else {
    errorMsg = 'SMTP requires both SMTP User (EMAIL_USER) and SMTP Pass Key (EMAIL_PASS)';
  }

  try {
    await EmailLog.create({
      to: params.to,
      subject: params.subject,
      type: params.type,
      orderNumber: params.orderNumber,
      referenceNumber: params.referenceNumber,
      status,
      htmlPreview: html,
      error: errorMsg,
    });
  } catch (logErr) {
    console.error('Failed to log email:', logErr);
  }

  return { status, error: errorMsg };
}

export async function verifyAndSendTestEmail(testTo: string) {
  const cfg = await resolveSmtpConfig();
  if (!cfg.isReady) {
    return {
      ok: false,
      status: 'simulated' as const,
      error:
        'Missing SMTP User (Gmail email) or App Password. Set EMAIL_USER & EMAIL_PASS in .env.local or save them in SMTP Email Config.',
    };
  }
  const transporter = nodemailer.createTransport({
    host: cfg.smtpHost,
    port: cfg.smtpPort,
    secure: cfg.smtpPort === 465,
    auth: { user: cfg.smtpUser, pass: cfg.smtpPass },
  });
  try {
    await transporter.verify();
  } catch (err) {
    return {
      ok: false,
      status: 'failed' as const,
      error: err instanceof Error ? err.message : 'SMTP verification failed',
    };
  }

  const res = await sendStoreEmail({
    to: testTo,
    subject: `SMTP Test Verified | ${cfg.storeName}`,
    type: 'custom',
    title: 'Nodemailer SMTP Active',
    subtitle: 'Your store email gateway is verified and ready to deliver to customer mailboxes.',
    bodyHtml: `
      <div class="box">
        <p style="margin:0 0 6px;"><strong>SMTP Host:</strong> ${escapeHtml(cfg.smtpHost)}:${cfg.smtpPort}</p>
        <p style="margin:0;"><strong>Sender Account:</strong> ${escapeHtml(cfg.smtpUser)}</p>
      </div>
    `,
  });

  return {
    ok: res.status === 'sent',
    status: res.status,
    error: res.error,
  };
}

export async function sendOrderConfirmationEmail(order: {
  orderNumber: string;
  email: string;
  customerName: string;
  total: number;
  items: { name: string; quantity: number; price: number; size?: string }[];
  estimatedDelivery?: Date;
}) {
  const appUrl = resolvePublicAppUrl();
  const itemsHtml = order.items
    .map(
      (i) =>
        `<tr><td style="padding:6px 0;border-bottom:1px solid #eee;">${escapeHtml(i.name)}${i.size ? ` (${escapeHtml(i.size)})` : ''} × ${i.quantity}</td><td style="padding:6px 0;border-bottom:1px solid #eee;text-align:right;">$${(i.price * i.quantity).toLocaleString()}</td></tr>`
    )
    .join('');

  return sendStoreEmail({
    to: order.email,
    subject: `Order Confirmed — ${order.orderNumber} | ShopAssist AI`,
    type: 'order_confirmation',
    orderNumber: order.orderNumber,
    title: 'Thank You For Your Order',
    subtitle: `Hi ${order.customerName}, we've received your order ${order.orderNumber}.`,
    bodyHtml: `
      <div class="box">
        <p style="margin:0 0 8px;"><strong>Order Number:</strong> ${escapeHtml(order.orderNumber)}</p>
        <p style="margin:0 0 8px;"><strong>Estimated Delivery:</strong> ${order.estimatedDelivery ? new Date(order.estimatedDelivery).toDateString() : '5-7 Business Days'
      }</p>
        <table style="width:100%;border-collapse:collapse;margin-top:12px;">
          ${itemsHtml}
          <tr><td style="padding-top:10px;"><strong>Total</strong></td><td style="padding-top:10px;text-align:right;"><strong>$${order.total.toLocaleString()}</strong></td></tr>
        </table>
      </div>
      <a class="btn" href="${appUrl}/track-order?order=${encodeURIComponent(order.orderNumber)}">Track Your Order</a>
    `,
  });
}

export async function sendOrderTrackingEmail(order: {
  orderNumber: string;
  email: string;
  customerName: string;
  status: string;
  trackingNumber?: string;
  carrier?: string;
  note?: string;
}) {
  const appUrl = resolvePublicAppUrl();
  const isCancelled = order.status === 'cancelled';
  const isDelivered = order.status === 'delivered';
  return sendStoreEmail({
    to: order.email,
    subject: isCancelled
      ? `Order Cancelled — ${order.orderNumber} | ShopAssist AI`
      : `Order Update (${order.status.toUpperCase()}) — ${order.orderNumber} | ShopAssist AI`,
    type: isCancelled ? 'order_cancelled' : isDelivered ? 'order_delivered' : 'order_tracking',
    orderNumber: order.orderNumber,
    title: isCancelled ? 'Order Cancelled' : `Order Status: ${order.status.replace('_', ' ')}`,
    subtitle: `Update for order ${order.orderNumber}`,
    bodyHtml: `
      <p>Hi ${escapeHtml(order.customerName)},</p>
      <div class="box">
        <p style="margin:0 0 6px;"><strong>Status:</strong> ${escapeHtml(order.status.toUpperCase())}</p>
        ${order.trackingNumber ? `<p style="margin:0 0 6px;"><strong>Tracking Number:</strong> ${escapeHtml(order.trackingNumber)} (${escapeHtml(order.carrier || 'UPS Express')})</p>` : ''}
        ${order.note ? `<p style="margin:0;"><strong>Details:</strong> ${escapeHtml(order.note)}</p>` : ''}
      </div>
      <a class="btn" href="${appUrl}/track-order?order=${encodeURIComponent(order.orderNumber)}">View Live Tracking</a>
    `,
  });
}

export async function sendPaymentFailedEmail(params: {
  email: string;
  customerName: string;
  orderNumber: string;
  total: number;
}) {
  const appUrl = resolvePublicAppUrl();
  return sendStoreEmail({
    to: params.email,
    subject: `Payment Issue — Order ${params.orderNumber} | ShopAssist AI`,
    type: 'payment_failed',
    orderNumber: params.orderNumber,
    title: 'Card Payment Failed',
    subtitle: `We could not process payment for order ${params.orderNumber}.`,
    bodyHtml: `
      <p>Hi ${escapeHtml(params.customerName)},</p>
      <p>Your recent card transaction of <strong>$${params.total.toLocaleString()}</strong> did not go through. No amount was captured.</p>
      <a class="btn" href="${appUrl}/checkout">Try Checkout Again</a>
    `,
  });
}

export async function sendReturnEmail(params: {
  email: string;
  customerName: string;
  orderNumber: string;
  returnNumber: string;
  refundReference?: string;
  refundAmount: number;
  status: string;
  adminNote?: string;
}) {
  return sendStoreEmail({
    to: params.email,
    subject: `Return & Refund Update (${params.returnNumber}) | ShopAssist AI`,
    type: params.status === 'refunded' || params.refundReference ? 'refund_initiated' : 'return_requested',
    orderNumber: params.orderNumber,
    referenceNumber: params.returnNumber,
    title: 'Return & Refund Request Update',
    subtitle: `Reference: ${params.returnNumber} for Order ${params.orderNumber}`,
    bodyHtml: `
      <p>Hi ${escapeHtml(params.customerName)},</p>
      <div class="box">
        <p style="margin:0 0 6px;"><strong>Return Reference:</strong> ${escapeHtml(params.returnNumber)}</p>
        <p style="margin:0 0 6px;"><strong>Order Number:</strong> ${escapeHtml(params.orderNumber)}</p>
        <p style="margin:0 0 6px;"><strong>Status:</strong> ${escapeHtml(params.status === 'refunded' ? 'REFUNDED' : params.status === 'rejected' ? 'REJECT' : params.status === 'approved' ? 'APPROVED' : params.status.toUpperCase())}</p>
        <p style="margin:0 0 6px;"><strong>Refund Amount:</strong> $${params.refundAmount.toLocaleString()}</p>
        ${params.adminNote ? `<div class="reply-box"><strong>Admin Response:</strong><br/>${escapeHtml(params.adminNote)}</div>` : ''}
      </div>
    `,
  });
}

export async function sendTicketCreatedEmail(params: {
  email: string;
  customerName: string;
  ticketNumber: string;
  subject: string;
  message: string;
}) {
  const appUrl = resolvePublicAppUrl();
  return sendStoreEmail({
    to: params.email,
    subject: `Support Ticket Received [${params.ticketNumber}] — ${params.subject}`,
    type: 'ticket_created',
    referenceNumber: params.ticketNumber,
    title: 'Support Request Received',
    subtitle: `Ticket ${params.ticketNumber} has been logged with our Customer Care team.`,
    bodyHtml: `
      <p>Hi ${escapeHtml(params.customerName)},</p>
      <p>Thank you for contacting us. Our support team will reply directly to this email address.</p>
      <div class="box">
        <p style="margin:0 0 6px;"><strong>Ticket Number:</strong> ${escapeHtml(params.ticketNumber)}</p>
        <p style="margin:0 0 6px;"><strong>Subject:</strong> ${escapeHtml(params.subject)}</p>
        <div class="reply-box"><strong>Your Message:</strong><br/>${escapeHtml(params.message)}</div>
      </div>
      <a class="btn" href="${appUrl}/contact">Contact Support</a>
    `,
  });
}

export async function sendTicketReplyEmail(params: {
  email: string;
  customerName: string;
  ticketNumber: string;
  subject: string;
  status: string;
  replyMessage?: string;
}) {
  const appUrl = resolvePublicAppUrl();
  const hasReply = Boolean(params.replyMessage && params.replyMessage.trim());
  return sendStoreEmail({
    to: params.email,
    subject: `Re: ${params.subject} [${params.ticketNumber}] | ShopAssist AI`,
    type: hasReply ? 'ticket_reply' : 'ticket_update',
    referenceNumber: params.ticketNumber,
    title: hasReply ? 'New Reply from Customer Support' : `Ticket Status: ${params.status.replace('_', ' ')}`,
    subtitle: `Support Ticket ${params.ticketNumber}`,
    bodyHtml: `
      <p>Hi ${escapeHtml(params.customerName)},</p>
      <div class="box">
        <p style="margin:0 0 6px;"><strong>Ticket:</strong> ${escapeHtml(params.ticketNumber)}</p>
        <p style="margin:0 0 6px;"><strong>Subject:</strong> ${escapeHtml(params.subject)}</p>
        <p style="margin:0;"><strong>Current Status:</strong> ${escapeHtml(params.status.replace('_', ' ').toUpperCase())}</p>
      </div>
      ${hasReply
        ? `<div class="reply-box"><p style="margin:0 0 6px;"><strong>Reply from Support Team:</strong></p><p style="margin:0;white-space:pre-line;">${escapeHtml(params.replyMessage!.trim())}</p></div>`
        : `<p>Your support ticket status has been updated to <strong>${escapeHtml(params.status.replace('_', ' ').toUpperCase())}</strong>.</p>`
      }
      <a class="btn" href="${appUrl}/contact">Visit Customer Care</a>
    `,
  });
}

export async function sendWelcomeEmail(params: { email: string; name: string }) {
  const appUrl = resolvePublicAppUrl();
  return sendStoreEmail({
    to: params.email,
    subject: 'Welcome to ShopAssist AI',
    type: 'welcome',
    title: 'Welcome to ShopAssist AI',
    subtitle: `Hi ${params.name}, your ShopAssist AI account is ready.`,
    bodyHtml: `
      <p>Thank you for creating your <strong>ShopAssist AI</strong> account. You can now track orders, manage your saved addresses, and handle returns from your account dashboard.</p>
      <div class="box">
        <p style="margin:0;">New member code: <strong>WELCOME10</strong> (10% off at checkout).</p>
      </div>
      <a class="btn" href="${appUrl}/products">Browse Collections</a>
    `,
  });
}

export async function sendNewsletterWelcomeEmail(params: { email: string }) {
  const appUrl = resolvePublicAppUrl();
  return sendStoreEmail({
    to: params.email,
    subject: 'Your ShopAssist AI Newsletter Subscription',
    type: 'newsletter',
    title: 'Newsletter Subscription Confirmed',
    subtitle: 'You are subscribed to seasonal collection updates from ShopAssist AI.',
    bodyHtml: `
      <p>Thank you for subscribing to <strong>ShopAssist AI</strong>. We will send occasional updates when new seasonal collections and restocks arrive.</p>
      <div class="box">
        <p style="margin:0;">Subscriber code: <strong>WELCOME10</strong> (10% off at checkout).</p>
      </div>
      <a class="btn" href="${appUrl}/products">View Storefront</a>
    `,
  });
}

export async function sendAccountSecurityEmail(params: {
  email: string;
  name: string;
  summary: string;
}) {
  const appUrl = resolvePublicAppUrl();
  return sendStoreEmail({
    to: params.email,
    subject: 'Account Security & Profile Update | ShopAssist AI',
    type: 'security_alert',
    title: 'Account Updated',
    subtitle: `Hi ${params.name}, a change was saved to your account.`,
    bodyHtml: `
      <div class="box">
        <p style="margin:0;">${escapeHtml(params.summary)}</p>
      </div>
      <p style="font-size:12px;color:#666;">If you did not make this update, please contact our support team immediately.</p>
      <a class="btn" href="${appUrl}/account">View Your Account</a>
    `,
  });
}

export async function sendPasswordResetEmail(params: {
  email: string;
  name: string;
  resetUrl: string;
  role: string;
}) {
  const roleLabel = params.role === 'admin' ? 'Admin' : 'Customer';
  return sendStoreEmail({
    to: params.email,
    subject: 'Reset Your Password | ShopAssist AI',
    type: 'security_alert',
    title: 'Password Reset Request',
    subtitle: `Hi ${params.name}, we received a request to reset your ${roleLabel} account password.`,
    bodyHtml: `
      <p>Click the button below to choose a new password for your <strong>ShopAssist AI</strong> account. This link is valid for <strong>1 hour</strong>.</p>
      <a class="btn" href="${escapeHtml(params.resetUrl)}">Reset Password</a>
      <p style="font-size:12px;color:#666;margin-top:16px;">If you did not request a password reset, you can safely ignore this email — your password will remain unchanged.</p>
      <p style="font-size:11px;color:#888;word-break:break-all;">Direct link: ${escapeHtml(params.resetUrl)}</p>
    `,
  });
}
