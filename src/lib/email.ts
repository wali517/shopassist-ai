import crypto from 'crypto';
import nodemailer from 'nodemailer';
import connectDB from '@/lib/mongodb';
import EmailLog, { EmailDeliveryStatus, EmailErrorClassification, IEmailLog } from '@/lib/models/EmailLog';
import Newsletter from '@/lib/models/Newsletter';
import StoreSettings from '@/lib/models/StoreSettings';
import {
  buildUnsubscribeToken,
  classifySmtpError,
  computeRetryDelayMs,
  escapeHtml,
  formatCurrencyAmount,
  htmlToPlainText,
  redactSensitiveTokens,
  resolveAppBaseUrl,
} from '@/lib/emailHelpers';

export type StoreEmailType = IEmailLog['type'];

const DEFAULT_MAX_ATTEMPTS = 5;

function getUnsubscribeSecret(): string {
  return (
    process.env.AUTH_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    'shopassist-ai-super-secret-nextauth-key-2026'
  );
}

function cleanSmtpValue(val?: string | null, placeholders: string[] = []): string {
  const trimmed = (val || '').trim();
  if (!trimmed) return '';
  if (placeholders.some((p) => trimmed.toLowerCase() === p.toLowerCase())) return '';
  return trimmed;
}

function isValidEmailAddress(email?: string | null): boolean {
  if (!email) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function isRealRecipient(email?: string | null): boolean {
  if (!isValidEmailAddress(email)) return false;
  const trimmed = email!.trim().toLowerCase();
  return !['guest@shopassist.ai', 'guest@shopassistai.com', 'customer@shopassist.ai'].includes(trimmed);
}

function getEmailDomain(email: string): string {
  const idx = email.indexOf('@');
  return idx >= 0 ? email.slice(idx + 1).toLowerCase() : '';
}

export async function resolveSmtpConfig() {
  await connectDB();
  const settings = await StoreSettings.findOne({ key: 'global' }).select('+smtpPass').lean();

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
  const rawFrom =
    cleanSmtpValue(settings?.smtpFrom) ||
    cleanSmtpValue(process.env.EMAIL_FROM) ||
    smtpUser ||
    'wecare@shopassistai.com';
  const smtpFrom = isValidEmailAddress(rawFrom) ? rawFrom : smtpUser || 'wecare@shopassistai.com';
  const supportEmail =
    isValidEmailAddress(settings?.supportEmail) ? settings!.supportEmail : smtpFrom;

  return {
    smtpHost,
    smtpPort,
    smtpUser,
    smtpPass,
    smtpFrom,
    storeName: settings?.storeName || 'ShopAssist AI',
    supportEmail,
    supportPhone: settings?.supportPhone || '+1 (212) 555-0194',
    currency: settings?.currency || 'USD',
    isReady: Boolean(smtpUser && smtpPass),
  };
}

function resolveAlignedSender(cfg: Awaited<ReturnType<typeof resolveSmtpConfig>>) {
  const userDomain = getEmailDomain(cfg.smtpUser);
  const fromDomain = getEmailDomain(cfg.smtpFrom);
  const isConsumerWebmail = ['gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com', 'yahoo.com'].includes(
    userDomain
  );

  // For Gmail/webmail SMTP or when domains differ, use smtpUser as From so SPF/DKIM/DMARC align,
  // and set Reply-To to the configured support/from address.
  const senderEmail =
    isConsumerWebmail || !isValidEmailAddress(cfg.smtpFrom) || (userDomain && fromDomain !== userDomain)
      ? cfg.smtpUser
      : cfg.smtpFrom;
  const safeDisplayName = cfg.storeName.replace(/["<>]/g, '').trim() || 'ShopAssist AI';
  const fromHeader = `"${safeDisplayName}" <${senderEmail}>`;
  const replyTo = isValidEmailAddress(cfg.supportEmail)
    ? cfg.supportEmail
    : isValidEmailAddress(cfg.smtpFrom)
      ? cfg.smtpFrom
      : senderEmail;

  return { fromHeader, replyTo, senderDomain: getEmailDomain(senderEmail) || 'shopassistai.com' };
}

function wrapEmailHtml(params: {
  title: string;
  subtitle: string;
  bodyHtml: string;
  storeName: string;
  supportEmail: string;
  supportPhone: string;
  unsubscribeUrl?: string;
}): string {
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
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
  <body style="font-family:Arial,sans-serif;margin:0;padding:0;background:#f6f6f8;color:#222222;">
    <div class="container" style="max-width:620px;margin:24px auto;background:#ffffff;border:1px solid #e5e5e5;">
      <div class="header" style="background:#000000;color:#ffffff;padding:28px 32px;text-align:center;">
        <p class="brand" style="font-size:20px;font-weight:700;letter-spacing:0.22em;text-transform:uppercase;margin:0;">${escapeHtml(params.storeName.toUpperCase())}</p>
      </div>
      <div class="content" style="padding:32px;line-height:1.6;font-size:14px;">
        <h1 class="title" style="font-size:20px;font-weight:600;margin:0 0 8px;text-transform:uppercase;letter-spacing:0.05em;">${escapeHtml(params.title)}</h1>
        <p class="subtitle" style="color:#666666;margin:0 0 24px;font-size:13px;">${escapeHtml(params.subtitle)}</p>
        ${params.bodyHtml}
      </div>
      <div class="footer" style="background:#f6f6f8;padding:20px 32px;text-align:center;font-size:12px;color:#666666;border-top:1px solid #e5e5e5;">
        <p style="margin:0 0 6px;">${escapeHtml(params.storeName)} Customer Care · ${escapeHtml(params.supportEmail)} · ${escapeHtml(params.supportPhone)}</p>
        ${params.unsubscribeUrl ? `<p style="margin:6px 0;"><a href="${escapeHtml(params.unsubscribeUrl)}" style="color:#555555;text-decoration:underline;">Unsubscribe from marketing updates</a></p>` : ''}
        <p style="margin:6px 0 0;">© ${new Date().getFullYear()} ${escapeHtml(params.storeName)}. All rights reserved.</p>
      </div>
    </div>
  </body>
</html>`;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function createTransporter(cfg: Awaited<ReturnType<typeof resolveSmtpConfig>>) {
  return nodemailer.createTransport({
    host: cfg.smtpHost,
    port: cfg.smtpPort,
    secure: cfg.smtpPort === 465,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
    auth: { user: cfg.smtpUser, pass: cfg.smtpPass },
  });
}

async function attemptSmtpDelivery(params: {
  cfg: Awaited<ReturnType<typeof resolveSmtpConfig>>;
  to: string;
  subject: string;
  html: string;
  text: string;
  type: StoreEmailType;
  unsubscribeUrl?: string;
  idempotencyKey?: string;
}): Promise<{
  ok: boolean;
  messageId?: string;
  providerResponse?: string;
  classification?: EmailErrorClassification;
  retryAfterMs?: number;
  error?: string;
}> {
  const { cfg, to, subject, html, text, type, unsubscribeUrl, idempotencyKey } = params;
  const { fromHeader, replyTo, senderDomain } = resolveAlignedSender(cfg);
  const transporter = createTransporter(cfg);

  const headers: Record<string, string> = {
    'X-Auto-Response-Suppress': 'OOF, AutoReply',
  };
  if (idempotencyKey) {
    headers['X-Entity-Ref-ID'] = idempotencyKey;
  }
  if (type === 'newsletter' && unsubscribeUrl) {
    headers['List-Unsubscribe'] = `<${unsubscribeUrl}>`;
    headers['List-Unsubscribe-Post'] = 'List-Unsubscribe=One-Click';
  }

  try {
    const info = await transporter.sendMail({
      from: fromHeader,
      replyTo,
      to: to.trim(),
      subject,
      html,
      text,
      messageId: `<${crypto.randomUUID()}@${senderDomain}>`,
      headers,
    });
    return {
      ok: true,
      messageId: info.messageId,
      providerResponse: info.response,
    };
  } catch (err) {
    const classified = classifySmtpError(err);
    return {
      ok: false,
      classification: classified.classification,
      retryAfterMs: classified.retryAfterMs,
      error: classified.message,
    };
  }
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
  idempotencyKey?: string;
  unsubscribeUrl?: string;
}): Promise<{ status: EmailDeliveryStatus; error?: string; messageId?: string; deduplicated?: boolean }> {
  const cfg = await resolveSmtpConfig();
  const recipient = params.to.trim();

  // Check idempotency before sending to prevent duplicate transactional emails
  if (params.idempotencyKey) {
    const existing = await EmailLog.findOne({ idempotencyKey: params.idempotencyKey })
      .select('status error providerMessageId')
      .lean();
    if (
      existing &&
      ['sent', 'delivered', 'sending', 'retry_scheduled', 'queued'].includes(existing.status)
    ) {
      return {
        status: existing.status,
        messageId: existing.providerMessageId,
        deduplicated: true,
      };
    }
  }

  // Respect marketing opt-out preferences for newsletter messages
  if (params.type === 'newsletter' && isValidEmailAddress(recipient)) {
    const sub = await Newsletter.findOne({ email: recipient.toLowerCase() }).select('isActive').lean();
    if (sub && sub.isActive === false) {
      return {
        status: 'simulated',
        error: 'Skipped newsletter email: recipient has unsubscribed.',
      };
    }
  }

  const html = wrapEmailHtml({
    title: params.title,
    subtitle: params.subtitle,
    bodyHtml: params.bodyHtml,
    storeName: cfg.storeName,
    supportEmail: cfg.supportEmail,
    supportPhone: cfg.supportPhone,
    unsubscribeUrl: params.unsubscribeUrl,
  });
  const text = htmlToPlainText(html);

  const safeHtmlPreview = redactSensitiveTokens(html);
  const safeTextPreview = redactSensitiveTokens(text);

  if (!isRealRecipient(recipient)) {
    const errorMsg = 'Skipped delivery for invalid or placeholder recipient address';
    try {
      await EmailLog.create({
        to: recipient || 'invalid',
        subject: params.subject,
        type: params.type,
        orderNumber: params.orderNumber,
        referenceNumber: params.referenceNumber,
        idempotencyKey: params.idempotencyKey,
        status: 'simulated',
        attemptCount: 0,
        maxAttempts: 0,
        errorClassification: 'permanent',
        htmlPreview: safeHtmlPreview,
        textPreview: safeTextPreview,
        error: errorMsg,
      });
    } catch (logErr) {
      console.error('Failed to log skipped email:', logErr);
    }
    return { status: 'simulated', error: errorMsg };
  }

  if (!cfg.isReady) {
    const errorMsg = 'SMTP requires both SMTP User (EMAIL_USER) and SMTP Pass Key (EMAIL_PASS)';
    try {
      await EmailLog.create({
        to: recipient,
        subject: params.subject,
        type: params.type,
        orderNumber: params.orderNumber,
        referenceNumber: params.referenceNumber,
        idempotencyKey: params.idempotencyKey,
        status: 'simulated',
        attemptCount: 0,
        maxAttempts: 0,
        errorClassification: 'configuration',
        htmlPreview: safeHtmlPreview,
        textPreview: safeTextPreview,
        error: errorMsg,
      });
    } catch (logErr) {
      console.error('Failed to log unconfigured email:', logErr);
    }
    return { status: 'simulated', error: errorMsg };
  }

  // Create persistent job record first so retries survive serverless termination
  const logDoc = await EmailLog.create({
    to: recipient,
    subject: params.subject,
    type: params.type,
    orderNumber: params.orderNumber,
    referenceNumber: params.referenceNumber,
    idempotencyKey: params.idempotencyKey,
    status: 'sending',
    attemptCount: 0,
    maxAttempts: DEFAULT_MAX_ATTEMPTS,
    lastAttemptAt: new Date(),
    htmlPreview: safeHtmlPreview,
    textPreview: safeTextPreview,
  });

  // Attempt 1 (immediate) + Attempt 2 (prompt ~1s retry on temporary error if safe)
  let finalStatus: EmailDeliveryStatus = 'failed';
  let finalError: string | undefined;
  let finalClassification: EmailErrorClassification | undefined;
  let messageId: string | undefined;
  let providerResponse: string | undefined;
  let attemptsDone = 0;

  for (let inlineAttempt = 1; inlineAttempt <= 2; inlineAttempt++) {
    attemptsDone = inlineAttempt;
    const res = await attemptSmtpDelivery({
      cfg,
      to: recipient,
      subject: params.subject,
      html,
      text,
      type: params.type,
      unsubscribeUrl: params.unsubscribeUrl,
      idempotencyKey: params.idempotencyKey || String(logDoc._id),
    });

    if (res.ok) {
      finalStatus = 'sent';
      finalError = undefined;
      finalClassification = undefined;
      messageId = res.messageId;
      providerResponse = res.providerResponse;
      break;
    }

    finalError = res.error;
    finalClassification = res.classification;
    console.error(`SMTP attempt ${inlineAttempt}/${DEFAULT_MAX_ATTEMPTS} failed:`, finalError);

    if (res.classification === 'permanent') {
      finalStatus = 'failed';
      break;
    }

    const delayMs = computeRetryDelayMs(inlineAttempt, res.retryAfterMs);
    if (inlineAttempt === 1 && delayMs <= 2500) {
      await sleep(delayMs);
      continue;
    }

    // Schedule remaining retries persistently in MongoDB (safe for Vercel serverless)
    finalStatus = 'retry_scheduled';
    const nextDelay = computeRetryDelayMs(inlineAttempt + 1, res.retryAfterMs);
    await EmailLog.findByIdAndUpdate(logDoc._id, {
      status: 'retry_scheduled',
      attemptCount: attemptsDone,
      lastAttemptAt: new Date(),
      nextRetryAt: new Date(Date.now() + nextDelay),
      errorClassification: finalClassification,
      error: finalError,
    });
    return { status: 'retry_scheduled', error: finalError };
  }

  // If still temporary failure after inline attempt 2, schedule attempt 3 in persistent queue
  if (finalStatus !== 'sent' && finalClassification === 'temporary' && attemptsDone < DEFAULT_MAX_ATTEMPTS) {
    finalStatus = 'retry_scheduled';
    const nextDelay = computeRetryDelayMs(attemptsDone + 1);
    await EmailLog.findByIdAndUpdate(logDoc._id, {
      status: 'retry_scheduled',
      attemptCount: attemptsDone,
      lastAttemptAt: new Date(),
      nextRetryAt: new Date(Date.now() + nextDelay),
      errorClassification: finalClassification,
      error: finalError,
    });
    return { status: 'retry_scheduled', error: finalError };
  }

  await EmailLog.findByIdAndUpdate(logDoc._id, {
    status: finalStatus,
    attemptCount: attemptsDone,
    lastAttemptAt: new Date(),
    nextRetryAt: undefined,
    providerMessageId: messageId,
    providerResponse,
    errorClassification: finalClassification,
    error: finalError,
  });

  return { status: finalStatus, error: finalError, messageId };
}

export async function processScheduledEmailRetries(limit = 10): Promise<{
  processed: number;
  sent: number;
  rescheduled: number;
  failed: number;
}> {
  const cfg = await resolveSmtpConfig();
  if (!cfg.isReady) {
    return { processed: 0, sent: 0, rescheduled: 0, failed: 0 };
  }

  let processed = 0;
  let sent = 0;
  let rescheduled = 0;
  let failed = 0;

  for (let i = 0; i < limit; i++) {
    // Atomically claim one due job so concurrent workers cannot double-send
    const job = await EmailLog.findOneAndUpdate(
      {
        status: 'retry_scheduled',
        nextRetryAt: { $lte: new Date() },
      },
      {
        $set: { status: 'sending', lastAttemptAt: new Date() },
      },
      { sort: { nextRetryAt: 1 }, new: true }
    );

    if (!job) break;
    processed++;

    const nextAttempt = (job.attemptCount || 0) + 1;
    const html = job.htmlPreview;
    const text = job.textPreview || htmlToPlainText(html);

    const res = await attemptSmtpDelivery({
      cfg,
      to: job.to,
      subject: job.subject,
      html,
      text,
      type: job.type,
      idempotencyKey: job.idempotencyKey || String(job._id),
    });

    if (res.ok) {
      sent++;
      await EmailLog.findByIdAndUpdate(job._id, {
        status: 'sent',
        attemptCount: nextAttempt,
        nextRetryAt: undefined,
        providerMessageId: res.messageId,
        providerResponse: res.providerResponse,
        errorClassification: undefined,
        error: undefined,
      });
    } else if (
      res.classification === 'temporary' &&
      nextAttempt < (job.maxAttempts || DEFAULT_MAX_ATTEMPTS)
    ) {
      rescheduled++;
      const delayMs = computeRetryDelayMs(nextAttempt + 1, res.retryAfterMs);
      await EmailLog.findByIdAndUpdate(job._id, {
        status: 'retry_scheduled',
        attemptCount: nextAttempt,
        nextRetryAt: new Date(Date.now() + delayMs),
        errorClassification: 'temporary',
        error: res.error,
      });
    } else {
      failed++;
      await EmailLog.findByIdAndUpdate(job._id, {
        status: 'failed',
        attemptCount: nextAttempt,
        nextRetryAt: undefined,
        errorClassification: res.classification || 'permanent',
        error: res.error,
      });
    }
  }

  return { processed, sent, rescheduled, failed };
}

export async function verifyAndSendTestEmail(testTo: string) {
  const cfg = await resolveSmtpConfig();
  if (!cfg.isReady) {
    return {
      ok: false,
      status: 'simulated' as const,
      error:
        'Missing SMTP User or App Password. Set EMAIL_USER & EMAIL_PASS in environment variables or save them in SMTP Email Config.',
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
    subject: `SMTP Test Verified | ${cfg.storeName}`,
    type: 'custom',
    title: 'SMTP Connection Verified',
    subtitle: 'Your store email gateway is active and ready to send customer notifications.',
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
    messageId: res.messageId,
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
  const cfg = await resolveSmtpConfig();
  const appUrl = resolveAppBaseUrl();
  const itemsHtml = order.items
    .map(
      (i) =>
        `<tr><td style="padding:6px 0;border-bottom:1px solid #eee;">${escapeHtml(i.name)}${i.size ? ` (${escapeHtml(i.size)})` : ''} × ${i.quantity}</td><td style="padding:6px 0;border-bottom:1px solid #eee;text-align:right;">${formatCurrencyAmount(i.price * i.quantity, cfg.currency)}</td></tr>`
    )
    .join('');

  return sendStoreEmail({
    to: order.email,
    subject: `Order Confirmed — ${order.orderNumber} | ${cfg.storeName}`,
    type: 'order_confirmation',
    orderNumber: order.orderNumber,
    idempotencyKey: `order_confirmation:${order.orderNumber}`,
    title: 'Thank You For Your Order',
    subtitle: `Hi ${order.customerName}, we've received your order ${order.orderNumber}.`,
    bodyHtml: `
      <div class="box">
        <p style="margin:0 0 8px;"><strong>Order Number:</strong> ${escapeHtml(order.orderNumber)}</p>
        <p style="margin:0 0 8px;"><strong>Estimated Delivery:</strong> ${
          order.estimatedDelivery ? new Date(order.estimatedDelivery).toDateString() : '5-7 Business Days'
        }</p>
        <table style="width:100%;border-collapse:collapse;margin-top:12px;">
          ${itemsHtml}
          <tr><td style="padding-top:10px;"><strong>Total</strong></td><td style="padding-top:10px;text-align:right;"><strong>${formatCurrencyAmount(order.total, cfg.currency)}</strong></td></tr>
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
  const cfg = await resolveSmtpConfig();
  const appUrl = resolveAppBaseUrl();
  const isCancelled = order.status === 'cancelled';
  const isDelivered = order.status === 'delivered';
  return sendStoreEmail({
    to: order.email,
    subject: isCancelled
      ? `Order Cancelled — ${order.orderNumber} | ${cfg.storeName}`
      : `Order Update (${order.status.toUpperCase()}) — ${order.orderNumber} | ${cfg.storeName}`,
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
  const cfg = await resolveSmtpConfig();
  const appUrl = resolveAppBaseUrl();
  return sendStoreEmail({
    to: params.email,
    subject: `Payment Issue — Order ${params.orderNumber} | ${cfg.storeName}`,
    type: 'payment_failed',
    orderNumber: params.orderNumber,
    idempotencyKey: `payment_failed:${params.orderNumber}`,
    title: 'Card Payment Failed',
    subtitle: `We could not process payment for order ${params.orderNumber}.`,
    bodyHtml: `
      <p>Hi ${escapeHtml(params.customerName)},</p>
      <p>Your recent card transaction of <strong>${formatCurrencyAmount(params.total, cfg.currency)}</strong> did not go through. No amount was captured.</p>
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
  const cfg = await resolveSmtpConfig();
  return sendStoreEmail({
    to: params.email,
    subject: `Return & Refund Update (${params.returnNumber}) | ${cfg.storeName}`,
    type: params.status === 'refunded' || params.refundReference ? 'refund_initiated' : 'return_requested',
    orderNumber: params.orderNumber,
    referenceNumber: params.returnNumber,
    idempotencyKey: `return_update:${params.returnNumber}:${params.status}`,
    title: 'Return & Refund Request Update',
    subtitle: `Reference: ${params.returnNumber} for Order ${params.orderNumber}`,
    bodyHtml: `
      <p>Hi ${escapeHtml(params.customerName)},</p>
      <div class="box">
        <p style="margin:0 0 6px;"><strong>Return Reference:</strong> ${escapeHtml(params.returnNumber)}</p>
        <p style="margin:0 0 6px;"><strong>Order Number:</strong> ${escapeHtml(params.orderNumber)}</p>
        <p style="margin:0 0 6px;"><strong>Status:</strong> ${escapeHtml(params.status === 'refunded' ? 'REFUNDED' : params.status === 'rejected' ? 'REJECT' : params.status === 'approved' ? 'APPROVED' : params.status.toUpperCase())}</p>
        <p style="margin:0 0 6px;"><strong>Refund Amount:</strong> ${formatCurrencyAmount(params.refundAmount, cfg.currency)}</p>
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
  const appUrl = resolveAppBaseUrl();
  return sendStoreEmail({
    to: params.email,
    subject: `Support Ticket Received [${params.ticketNumber}] — ${params.subject}`,
    type: 'ticket_created',
    referenceNumber: params.ticketNumber,
    idempotencyKey: `ticket_created:${params.ticketNumber}`,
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
  const cfg = await resolveSmtpConfig();
  const appUrl = resolveAppBaseUrl();
  const hasReply = Boolean(params.replyMessage && params.replyMessage.trim());
  return sendStoreEmail({
    to: params.email,
    subject: `Re: ${params.subject} [${params.ticketNumber}] | ${cfg.storeName}`,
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
      ${
        hasReply
          ? `<div class="reply-box"><p style="margin:0 0 6px;"><strong>Reply from Support Team:</strong></p><p style="margin:0;white-space:pre-line;">${escapeHtml(params.replyMessage!.trim())}</p></div>`
          : `<p>Your support ticket status has been updated to <strong>${escapeHtml(params.status.replace('_', ' ').toUpperCase())}</strong>.</p>`
      }
      <a class="btn" href="${appUrl}/contact">Visit Customer Care</a>
    `,
  });
}

export async function sendWelcomeEmail(params: { email: string; name: string }) {
  const cfg = await resolveSmtpConfig();
  const appUrl = resolveAppBaseUrl();
  return sendStoreEmail({
    to: params.email,
    subject: `Welcome to ${cfg.storeName} — Your Account Is Ready`,
    type: 'welcome',
    idempotencyKey: `welcome:${params.email.trim().toLowerCase()}`,
    title: `Welcome to ${cfg.storeName}`,
    subtitle: `Hi ${params.name}, your account has been created.`,
    bodyHtml: `
      <p>Thank you for joining <strong>${escapeHtml(cfg.storeName)}</strong>. You can now save wishlist favorites, track orders in real time, and manage returns effortlessly.</p>
      <a class="btn" href="${appUrl}/products">Explore New Arrivals</a>
    `,
  });
}

export async function sendNewsletterWelcomeEmail(params: { email: string }) {
  const cfg = await resolveSmtpConfig();
  const appUrl = resolveAppBaseUrl();
  const normalized = params.email.trim().toLowerCase();
  const token = buildUnsubscribeToken(normalized, getUnsubscribeSecret());
  const unsubscribeUrl = `${appUrl}/api/newsletter?email=${encodeURIComponent(normalized)}&unsubscribe=${token}`;

  return sendStoreEmail({
    to: normalized,
    subject: `Subscribed to ${cfg.storeName} Updates`,
    type: 'newsletter',
    idempotencyKey: `newsletter_welcome:${normalized}`,
    unsubscribeUrl,
    title: 'Newsletter Subscription Confirmed',
    subtitle: 'You are now subscribed to our collection & seasonal updates.',
    bodyHtml: `
      <p>Thank you for subscribing to <strong>${escapeHtml(cfg.storeName)}</strong> updates! You’ll hear about new seasonal arrivals and restocks.</p>
      <a class="btn" href="${appUrl}/products">Explore Collections</a>
    `,
  });
}

export async function sendAccountSecurityEmail(params: {
  email: string;
  name: string;
  summary: string;
}) {
  const cfg = await resolveSmtpConfig();
  const appUrl = resolveAppBaseUrl();
  return sendStoreEmail({
    to: params.email,
    subject: `Account Security & Profile Update | ${cfg.storeName}`,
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
  const cfg = await resolveSmtpConfig();
  const roleLabel = params.role === 'admin' ? 'Admin' : 'Customer';
  return sendStoreEmail({
    to: params.email,
    subject: `Reset Your Password | ${cfg.storeName}`,
    type: 'security_alert',
    title: 'Password Reset Request',
    subtitle: `Hi ${params.name}, we received a request to reset your ${roleLabel} account password.`,
    bodyHtml: `
      <p>Click the button below to choose a new password for your <strong>${escapeHtml(cfg.storeName)}</strong> account. This link is valid for <strong>1 hour</strong>.</p>
      <a class="btn" href="${escapeHtml(params.resetUrl)}">Reset Password</a>
      <p style="font-size:12px;color:#666;margin-top:16px;">If you did not request a password reset, you can safely ignore this email — your password will remain unchanged.</p>
      <p style="font-size:11px;color:#888;word-break:break-all;">Direct link: ${escapeHtml(params.resetUrl)}</p>
    `,
  });
}
