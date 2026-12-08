import crypto from 'crypto';
import { getAppUrl } from '@/lib/email';

function secret(): string {
  return process.env.NEXTAUTH_SECRET || process.env.ADMIN_SECRET || 'change-me';
}

export function signUnsubscribe(email: string): string {
  return crypto.createHmac('sha256', secret()).update(email.trim().toLowerCase()).digest('hex');
}

export function verifyUnsubscribe(email: string, token: string): boolean {
  const expected = signUnsubscribe(email);
  const a = Buffer.from(expected);
  const b = Buffer.from(token || '');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function buildUnsubscribeUrl(email: string): string {
  const base = getAppUrl();
  if (!base) return '';
  const e = email.trim().toLowerCase();
  return `${base}/api/newsletter/unsubscribe?email=${encodeURIComponent(e)}&token=${signUnsubscribe(e)}`;
}
