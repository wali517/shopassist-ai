import crypto from 'crypto';
import nodemailer from 'nodemailer';
import type SMTPTransport from 'nodemailer/lib/smtp-transport';
import connectDB from '@/lib/mongodb';
import EmailLog, { IEmailLog } from '@/lib/models/EmailLog';
import StoreSettings from '@/lib/models/StoreSettings';

export type StoreEmailType = IEmailLog['type'];

const BRAND = 'ShopAssist AI';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function cleanSmtpValue(val?: string | null, placeholders: string[] = []): string {
  const trimmed = (val || '').trim();
  if (!trimmed) return '';
  if (placeholders.some((p) => trimmed.toLowerCase() === p.toLowerCase())) return '';
  return trimmed;
}

// Accepts "a@b.com" or "Name <a@b.com>"; returns '' if there is no valid address
function extractEmail(val?: string | null): string {
  const raw = (val || '').trim();
  const address = (raw.match(/<([^<>]+)>/)?.[1] || raw).trim();
  return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(address) ? address : '';
}

function domainOf(email: string): string {
  return email.split('@')[1]?.toLowerCase() || '';
}

// Links to localhost or plain http in an email look like phishing to spam filters
function isPublicUrl(url: string): boolean {
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === 'https:' && hostname !== 'localhost' && !/^[\d.]+$/.test(hostname);
  } catch {
    return false;
  }
}

// Read the site address at RUNTIME. NEXT_PUBLIC_* values are frozen into the build, so a build made
// with localhost keeps sending localhost links forever. APP_URL (a normal server variable) wins.
export function getAppUrl(): string {
  const candidates = [
    process.env.APP_URL,
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.NEXTAUTH_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '',
  ]
    .map((c) => (c || '').trim().replace(/\/+$/, ''))
    .filter(Boolean);
  return candidates.find(isPublicUrl) || candidates[0] || '';
}

function linkButton(path: string, label: string): string {
  const appUrl = getAppUrl();
  if (!isPublicUrl(appUrl)) {
    console.warn(`Email button "${label}" left out: set APP_URL to your public https URL`);
    return '';
  }
  return `<a class="btn" href="${escapeHtml(appUrl + path)}">${escapeHtml(label)}</a>`;
}

// Plain-text version of the email. HTML-only mail scores worse with spam filters.
function htmlToText(html: string): string {
  return html
    .replace(/<head[\s\S]*?<\/head>/gi, '')
    .replace(/<!DOCTYPE[^>]*>/gi, '')
    .replace(/<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, '\n$2: $1\n')
    .replace(/<br\s*\/?>|<\/(p|div|h1|tr|table)>/gi, '\n')
    .replace(/<\/td>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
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
  const smtpPort = Number(settings?.smtpPort || process.env.EMAIL_PORT || 587) || 587;
  const smtpUser =
    cleanSmtpValue(settings?.smtpUser, ['your-email@gmail.com']) ||
    cleanSmtpValue(process.env.EMAIL_USER, ['your-email@gmail.com']);
  const smtpPassRaw =
    cleanSmtpValue(settings?.smtpPass, ['your-app-password', 'your-smtp-pass']) ||
    cleanSmtpValue(process.env.EMAIL_PASS, ['your-app-password', 'your-smtp-pass']);
  const isGmail = smtpHost.toLowerCase().includes('gmail');
  const smtpPass = isGmail ? smtpPassRaw.replace(/\s+/g, '') : smtpPassRaw;
  // Never fall back to an address on a domain you may not own
  const smtpFrom =
    extractEmail(cleanSmtpValue(settings?.smtpFrom)) ||
    extractEmail(process.env.EMAIL_FROM) ||
    extractEmail(smtpUser);
  // Gmail must send as the logged-in account; other providers use your verified From address
  const senderAddress = isGmail ? extractEmail(smtpUser) : smtpFrom;

  return {
    smtpHost,
    smtpPort,
    smtpUser,
    smtpPass,
    smtpFrom,
    senderAddress,
    storeName: settings?.storeName || 'ShopAssist AI',
    // Skip the demo values saved by the database defaults: they are not your real contacts
    supportEmail: cleanSmtpValue(settings?.supportEmail, ['wecare@shopassistai.com']) || senderAddress,
    supportPhone: cleanSmtpValue(settings?.supportPhone, ['+1 (212) 555-0194']),
    // The seeded demo address is fake; a made-up postal address in a footer looks like phishing
    storeAddress: cleanSmtpValue(settings?.address, ['350 Fifth Avenue, Suite 4200, New York, NY 10118, USA']),
    isReady: Boolean(smtpUser && smtpPass && senderAddress),
  };
}

function wrapEmailHtml(params: {
  title: string;
  subtitle: string;
  bodyHtml: string;
  storeName: string;
  supportEmail: string;
  supportPhone: string;
  storeAddress?: string;
  reason?: string;
}): string {
  const contactLine = [`${params.storeName} Customer Care`, params.supportEmail, params.supportPhone]
    .filter(Boolean)
    .map(escapeHtml)
    .join(' · ');

  return `<!DOCTYPE html>
  <html lang="en">
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <title>${escapeHtml(params.title)}</title>
      <style>
        body { font-family: 'Montserrat', Arial, sans-serif; margin: 0; padding: 0; background: #f6f6f8; color: #222222; }
        .container { max-width: 620px; margin: 24px auto; background: #ffffff; border: 1px solid #e5e5e5; }
        .header { background: #000000; color: #ffffff; padding: 28px 32px; text-align: center; }
        .brand { font-size: 20px; font-weight: 700; letter-spacing: 0.22em; text-transform: uppercase; margin: 0; }
        .content { padding: 32px; line-height: 1.6; font-size: 14px; }
        .title { font-size: 20px; font-weight: 600; margin: 0 0 8px; text-transform: uppercase; letter-spacing: 0.05em; }
        .subtitle { color: #666666; margin: 0 0 24px; font-size: 13px; }
        .box { background: #f9f9f9; border: 1px solid #e5e5e5; padding: 16px 20px; margin: 20px 0; }
        .reply-box { background: #ffffff; border-left: 3px solid #000000; padding: 14px 18px; margin: 16px 0; }
        .btn { display: inline-block; background: #222222; color: #ffffff !important; text-decoration: none; padding: 12px 28px; border-radius: 8px; font-weight: 600; font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; margin-top: 16px; }
        .footer { background: #f6f6f8; padding: 20px 32px; text-align: center; font-size: 12px; color: #666666; border-top: 1px solid #e5e5e5; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <p class="brand">${escapeHtml(params.storeName)}</p>
        </div>
        <div class="content">
          <h1 class="title">${escapeHtml(params.title)}</h1>
          <p class="subtitle">${escapeHtml(params.subtitle)}</p>
          ${params.bodyHtml}
        </div>
        <div class="footer">
          <p>${contactLine}</p>
          ${params.storeAddress ? `<p>${escapeHtml(params.storeAddress)}</p>` : ''}
          ${params.reason ? `<p>${escapeHtml(params.reason)}</p>` : ''}
          <p>© ${new Date().getFullYear()} ${escapeHtml(params.storeName)}. All rights reserved.</p>
        </div>
      </div>
    </body>
  </html>`;
}

function createTransporter(cfg: { smtpHost: string; smtpPort: number; smtpUser: string; smtpPass: string }) {
  const secure = cfg.smtpPort === 465;
  const options: SMTPTransport.Options = {
    host: cfg.smtpHost,
    port: cfg.smtpPort,
    secure,
    // Never fall back to unencrypted SMTP on 587/25
    requireTLS: !secure,
    auth: { user: cfg.smtpUser, pass: cfg.smtpPass },
    tls: { minVersion: 'TLSv1.2' },
    // Without timeouts a blocked SMTP port hangs the whole API request until the platform kills it
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 25_000,
  };
  return nodemailer.createTransport(options);
}

// Display name shown as the sender. No quotes, commas, line breaks or angle brackets (header-safe).
function cleanFromName(name: string): string {
  return name.replace(/[\r\n<>\"',;:@]+/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, 60) || BRAND;
}

function cleanSubject(subject: string): string {
  return subject.replace(/[\r\n]+/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, 150);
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
  // Set only for subscription mail (newsletter), never for orders or password resets
  isSubscription?: boolean;
  unsubscribeUrl?: string;
}) {
  const cfg = await resolveSmtpConfig();

  const oneClickUrl =
    params.unsubscribeUrl && isPublicUrl(params.unsubscribeUrl) ? params.unsubscribeUrl : '';
  const unsubscribeLink = oneClickUrl || `mailto:${cfg.senderAddress}?subject=unsubscribe`;
  const headers: Record<string, { prepared: boolean; value: string } | string> = {};
  let bodyHtml = params.bodyHtml;

  if (params.isSubscription) {
    headers['Precedence'] = 'bulk';
    headers['List-Unsubscribe'] = { prepared: true, value: `<${unsubscribeLink}>` };
    if (oneClickUrl) {
      headers['List-Unsubscribe-Post'] = { prepared: true, value: 'List-Unsubscribe=One-Click' };
    }
    bodyHtml += `<p style="font-size:12px;color:#666;"><a href="${escapeHtml(unsubscribeLink)}">Unsubscribe</a></p>`;
  }

  // One-to-one mail triggered by an action (orders, resets, tickets) is marked as automatic (RFC 3834)
  if (!params.isSubscription) headers['Auto-Submitted'] = 'auto-generated';

  const html = wrapEmailHtml({
    title: params.title,
    subtitle: params.subtitle,
    bodyHtml,
    storeName: cfg.storeName,
    supportEmail: cfg.supportEmail,
    supportPhone: cfg.supportPhone,
    storeAddress: cfg.storeAddress,
    reason: params.isSubscription
      ? `You are receiving this because ${params.to.trim()} subscribed to ${cfg.storeName} updates.`
      : `You are receiving this email because of activity on your ${cfg.storeName} account or order.`,
  });

  let status: 'sent' | 'simulated' | 'failed' = 'simulated';
  let errorMsg: string | undefined;

  if (!isRealRecipient(params.to)) {
    errorMsg = 'Skipped delivery for placeholder recipient address';
  } else if (cfg.isReady) {
    const transporter = createTransporter(cfg);

    // A Reply-To on a different domain from From is a common spam signal
    const replyTo = [cfg.supportEmail, cfg.smtpFrom].find(
      (address) => extractEmail(address) && domainOf(address) === domainOf(cfg.senderAddress)
    );

    const maxAttempts = 3;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        await transporter.sendMail({
          from: { name: cleanFromName(cfg.storeName), address: cfg.senderAddress },
          // Bounce address = the same address as From, so SPF and DMARC line up
          sender: cfg.senderAddress,
          envelope: { from: cfg.senderAddress, to: params.to.trim() },
          // Message-ID on the sender's own domain (a mismatched domain is a spam signal)
          messageId: `<${crypto.randomUUID()}@${domainOf(cfg.senderAddress)}>`,
          replyTo,
          to: params.to.trim(),
          subject: cleanSubject(params.subject),
          html,
          text: htmlToText(html),
          headers,
        });
        status = 'sent';
        errorMsg = undefined;
        break;
      } catch (err) {
        status = 'failed';
        errorMsg = err instanceof Error ? err.message : 'SMTP delivery failed';
        console.error(`SMTP attempt ${attempt}/${maxAttempts} failed:`, errorMsg);
        // 5xx is a permanent rejection; retrying it hurts sender reputation
        if (((err as { responseCode?: number }).responseCode ?? 0) >= 500) break;
        if (attempt < maxAttempts) {
          await sleep(attempt * 1200);
        }
      }
    }
  } else {
    errorMsg =
      'SMTP needs EMAIL_USER, EMAIL_PASS and a valid sender address (EMAIL_FROM for non-Gmail providers)';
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
        'Missing SMTP user, password or sender address. Set EMAIL_USER, EMAIL_PASS (and EMAIL_FROM for non-Gmail) in .env.local or save them in SMTP Email Config.',
    };
  }
  const transporter = createTransporter(cfg);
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
    subject: `Test email from ${cfg.storeName}`,
    type: 'custom',
    title: 'Email Setup Working',
    subtitle: 'Your store can send email.',
    bodyHtml: `
      <div class="box">
        <p style="margin:0 0 6px;"><strong>SMTP Host:</strong> ${escapeHtml(cfg.smtpHost)}:${cfg.smtpPort}</p>
        <p style="margin:0 0 6px;"><strong>Sender Account:</strong> ${escapeHtml(cfg.senderAddress)}</p>
        <p style="margin:0;"><strong>Site link used in emails:</strong> ${escapeHtml(getAppUrl() || 'NOT SET')}</p>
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
  const itemsHtml = order.items
    .map(
      (i) =>
        `<tr><td style="padding:6px 0;border-bottom:1px solid #eee;">${escapeHtml(i.name)}${i.size ? ` (${escapeHtml(i.size)})` : ''} × ${i.quantity}</td><td style="padding:6px 0;border-bottom:1px solid #eee;text-align:right;">$${(i.price * i.quantity).toLocaleString()}</td></tr>`
    )
    .join('');

  return sendStoreEmail({
    to: order.email,
    subject: `Your order ${order.orderNumber} is confirmed`,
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
      ${linkButton(`/track-order?order=${encodeURIComponent(order.orderNumber)}`, 'Track Your Order')}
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
  const isCancelled = order.status === 'cancelled';
  const isDelivered = order.status === 'delivered';
  const statusLabel = order.status.replace(/_/g, ' ');
  return sendStoreEmail({
    to: order.email,
    subject: isCancelled
      ? `Your order ${order.orderNumber} has been cancelled`
      : `Update on your order ${order.orderNumber}: ${statusLabel}`,
    type: isCancelled ? 'order_cancelled' : isDelivered ? 'order_delivered' : 'order_tracking',
    orderNumber: order.orderNumber,
    title: isCancelled ? 'Order Cancelled' : `Order Status: ${statusLabel}`,
    subtitle: `Update for order ${order.orderNumber}`,
    bodyHtml: `
      <p>Hi ${escapeHtml(order.customerName)},</p>
      <div class="box">
        <p style="margin:0 0 6px;"><strong>Status:</strong> ${escapeHtml(statusLabel.toUpperCase())}</p>
        ${order.trackingNumber ? `<p style="margin:0 0 6px;"><strong>Tracking Number:</strong> ${escapeHtml(order.trackingNumber)} (${escapeHtml(order.carrier || 'UPS Express')})</p>` : ''}
        ${order.note ? `<p style="margin:0;"><strong>Details:</strong> ${escapeHtml(order.note)}</p>` : ''}
      </div>
      ${linkButton(`/track-order?order=${encodeURIComponent(order.orderNumber)}`, 'View Live Tracking')}
    `,
  });
}

export async function sendPaymentFailedEmail(params: {
  email: string;
  customerName: string;
  orderNumber: string;
  total: number;
}) {
  return sendStoreEmail({
    to: params.email,
    subject: `Payment problem with your order ${params.orderNumber}`,
    type: 'payment_failed',
    orderNumber: params.orderNumber,
    title: 'Card Payment Failed',
    subtitle: `We could not process payment for order ${params.orderNumber}.`,
    bodyHtml: `
      <p>Hi ${escapeHtml(params.customerName)},</p>
      <p>Your recent card transaction of <strong>$${params.total.toLocaleString()}</strong> did not go through. No amount was captured.</p>
      ${linkButton('/checkout', 'Try Checkout Again')}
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
    subject: `Update on your return ${params.returnNumber}`,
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
        <p style="margin:0 0 6px;"><strong>Status:</strong> ${escapeHtml(params.status === 'rejected' ? 'REJECTED' : params.status.replace(/_/g, ' ').toUpperCase())}</p>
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
  return sendStoreEmail({
    to: params.email,
    subject: `We received your support request ${params.ticketNumber}`,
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
      ${linkButton('/contact', 'Contact Support')}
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
  const hasReply = Boolean(params.replyMessage && params.replyMessage.trim());
  const statusLabel = params.status.replace(/_/g, ' ');
  return sendStoreEmail({
    to: params.email,
    subject: hasReply
      ? `New reply to your support request ${params.ticketNumber}`
      : `Update on your support request ${params.ticketNumber}`,
    type: hasReply ? 'ticket_reply' : 'ticket_update',
    referenceNumber: params.ticketNumber,
    title: hasReply ? 'New Reply from Customer Support' : `Ticket Status: ${statusLabel}`,
    subtitle: `Support Ticket ${params.ticketNumber}`,
    bodyHtml: `
      <p>Hi ${escapeHtml(params.customerName)},</p>
      <div class="box">
        <p style="margin:0 0 6px;"><strong>Ticket:</strong> ${escapeHtml(params.ticketNumber)}</p>
        <p style="margin:0 0 6px;"><strong>Subject:</strong> ${escapeHtml(params.subject)}</p>
        <p style="margin:0;"><strong>Current Status:</strong> ${escapeHtml(statusLabel.toUpperCase())}</p>
      </div>
      ${hasReply
        ? `<div class="reply-box"><p style="margin:0 0 6px;"><strong>Reply from Support Team:</strong></p><p style="margin:0;white-space:pre-line;">${escapeHtml(params.replyMessage!.trim())}</p></div>`
        : `<p>Your support ticket status has been updated to <strong>${escapeHtml(statusLabel.toUpperCase())}</strong>.</p>`
      }
      ${linkButton('/contact', 'Visit Customer Care')}
    `,
  });
}

export async function sendWelcomeEmail(params: { email: string; name: string }) {
  return sendStoreEmail({
    to: params.email,
    subject: `Welcome to ${BRAND}, your account is ready`,
    type: 'welcome',
    title: 'Welcome to ShopAssist AI',
    subtitle: `Hi ${params.name}, your account has been created.`,
    bodyHtml: `
      <p>Thank you for joining <strong>ShopAssist AI</strong>. You can now save wishlist items, track your orders and manage returns.</p>
      ${linkButton('/products', 'View Products')}
    `,
  });
}

export async function sendNewsletterWelcomeEmail(params: { email: string; unsubscribeUrl?: string }) {
  return sendStoreEmail({
    to: params.email,
    subject: `You are subscribed to ${BRAND} updates`,
    type: 'newsletter',
    title: 'Newsletter Subscription Confirmed',
    subtitle: 'You are now subscribed to our collection and seasonal updates.',
    isSubscription: true,
    unsubscribeUrl: params.unsubscribeUrl,
    bodyHtml: `
      <p>Thank you for subscribing. We will email you about new arrivals, restocks and offers.</p>
      <p>Your subscriber code <strong>WELCOME10</strong> gives 10% off at cart or checkout.</p>
      ${linkButton('/products', 'View Products')}
    `,
  });
}

export async function sendAccountSecurityEmail(params: {
  email: string;
  name: string;
  summary: string;
}) {
  return sendStoreEmail({
    to: params.email,
    subject: 'Your account details were updated',
    type: 'security_alert',
    title: 'Account Updated',
    subtitle: `Hi ${params.name}, a change was saved to your account.`,
    bodyHtml: `
      <div class="box">
        <p style="margin:0;">${escapeHtml(params.summary)}</p>
      </div>
      <p style="font-size:12px;color:#666;">If you did not make this update, please contact our support team.</p>
      ${linkButton('/account', 'View Your Account')}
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
  if (!isPublicUrl(params.resetUrl)) {
    console.warn('Password reset link is not a public https URL; this email is likely to be marked as spam');
  }
  return sendStoreEmail({
    to: params.email,
    subject: `Reset your ${BRAND} password`,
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