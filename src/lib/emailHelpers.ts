import crypto from 'crypto';

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function htmlToPlainText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<a\s+[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, '$2 ($1)')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|tr|h1|h2|h3|li)>/gi, '\n')
    .replace(/<td[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function redactSensitiveTokens(content: string): string {
  return content
    .replace(/([?&]token=)[^&\s"'<>]+/gi, '$1[REDACTED]')
    .replace(/(password\s*reset\s*token\s*[:=]\s*)[a-z0-9_-]+/gi, '$1[REDACTED]');
}

export function formatCurrencyAmount(amount: number, currency = 'USD'): string {
  const code = (currency || 'USD').trim().toUpperCase();
  const symbolMap: Record<string, string> = {
    USD: '$',
    EUR: '€',
    GBP: '£',
    CAD: 'CA$',
    AUD: 'A$',
    PKR: 'Rs. ',
    AED: 'AED ',
    SAR: 'SAR ',
    INR: '₹',
  };
  const prefix = symbolMap[code] || `${code} `;
  return `${prefix}${Number(amount || 0).toLocaleString()}`;
}

export function resolveAppBaseUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim()}`
      : '') ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL.trim()}` : '') ||
    'http://localhost:3000';
  try {
    const parsed = new URL(raw);
    return parsed.toString().replace(/\/$/, '');
  } catch {
    return 'http://localhost:3000';
  }
}

export function classifySmtpError(err: unknown): {
  classification: 'temporary' | 'permanent' | 'configuration';
  retryAfterMs?: number;
  message: string;
} {
  const anyErr = err as {
    message?: string;
    code?: string;
    responseCode?: number;
    response?: string;
  } | null;
  const message = anyErr?.message || (err instanceof Error ? err.message : 'SMTP delivery failed');
  const code = (anyErr?.code || '').toUpperCase();
  const responseCode = Number(anyErr?.responseCode || 0);
  const fullText = `${message} ${anyErr?.response || ''}`.toLowerCase();

  let retryAfterMs: number | undefined;
  const retryAfterMatch = fullText.match(/retry[- ]after\s*[:=]?\s*(\d+)\s*(s|sec|seconds|m|min)?/i);
  if (retryAfterMatch?.[1]) {
    const n = Number.parseInt(retryAfterMatch[1], 10);
    if (Number.isFinite(n) && n > 0) {
      const isMin = Boolean(retryAfterMatch[2] && retryAfterMatch[2].startsWith('m'));
      retryAfterMs = Math.min((isMin ? n * 60 : n) * 1000, 600_000);
    }
  }

  // Permanent authentication / recipient / syntax errors -> never retry
  if (
    code === 'EAUTH' ||
    (responseCode >= 500 && responseCode < 600) ||
    /\b(535|550|551|552|553|554|501|502|503)\b/.test(fullText) ||
    /\b(invalid recipient|user unknown|no such user|mailbox unavailable|authentication failed|bad credentials|username and password not accepted)\b/i.test(
      fullText
    )
  ) {
    return { classification: 'permanent', message };
  }

  // Temporary network / rate-limit / 4xx SMTP errors -> eligible for retry
  if (
    ['ETIMEDOUT', 'ESOCKET', 'ECONNRESET', 'ECONNREFUSED', 'EHOSTUNREACH', 'EAI_AGAIN', 'ENOTFOUND'].includes(code) ||
    (responseCode >= 400 && responseCode < 500) ||
    /\b(421|450|451|452|429|timeout|timed out|try again|rate limit|too many connections|temporarily|service unavailable|connection closed)\b/i.test(
      fullText
    )
  ) {
    return { classification: 'temporary', retryAfterMs, message };
  }

  return { classification: 'temporary', retryAfterMs, message };
}

export function computeRetryDelayMs(attemptNumber: number, retryAfterMs?: number): number {
  const backoffTableMs = [1000, 4000, 15000, 60000, 300000];
  const idx = Math.min(Math.max(0, attemptNumber - 1), backoffTableMs.length - 1);
  const base = backoffTableMs[idx];
  return Math.max(base, retryAfterMs || 0);
}

export function buildUnsubscribeToken(email: string, secret: string): string {
  return crypto
    .createHmac('sha256', secret)
    .update(email.trim().toLowerCase())
    .digest('hex');
}

export function verifyUnsubscribeToken(email: string, token: string, secret: string): boolean {
  const expected = buildUnsubscribeToken(email, secret);
  if (expected.length !== token.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(token));
}
