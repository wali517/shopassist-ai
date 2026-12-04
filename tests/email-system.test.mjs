import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildUnsubscribeToken,
  classifySmtpError,
  computeRetryDelayMs,
  escapeHtml,
  formatCurrencyAmount,
  htmlToPlainText,
  redactSensitiveTokens,
  verifyUnsubscribeToken,
} from '../src/lib/emailHelpers.ts';

test('classifies temporary vs permanent SMTP errors accurately', () => {
  const tempTimeout = classifySmtpError({ code: 'ETIMEDOUT', message: 'Connection timed out' });
  assert.equal(tempTimeout.classification, 'temporary');

  const temp4xx = classifySmtpError({ responseCode: 421, message: '421 4.7.0 Try again later, Retry-After: 30s' });
  assert.equal(temp4xx.classification, 'temporary');
  assert.equal(temp4xx.retryAfterMs, 30000);

  const perm550 = classifySmtpError({ responseCode: 550, message: '550 5.1.1 User unknown' });
  assert.equal(perm550.classification, 'permanent');

  const permAuth = classifySmtpError({ code: 'EAUTH', responseCode: 535, message: '535 Authentication failed' });
  assert.equal(permAuth.classification, 'permanent');
});

test('computes ~1s initial retry and exponential backoff while respecting Retry-After', () => {
  assert.equal(computeRetryDelayMs(1), 1000);
  assert.equal(computeRetryDelayMs(2), 4000);
  assert.equal(computeRetryDelayMs(3), 15000);
  assert.equal(computeRetryDelayMs(4), 60000);
  assert.equal(computeRetryDelayMs(1, 5000), 5000);
});

test('redacts active password-reset tokens from email logs', () => {
  const rawHtml = '<a href="https://shop.example.com/auth/reset-password?token=secret123456">Reset</a>';
  const redacted = redactSensitiveTokens(rawHtml);
  assert.ok(!redacted.includes('secret123456'));
  assert.ok(redacted.includes('token=[REDACTED]'));
});

test('escapes HTML and generates clean plain-text alternatives', () => {
  assert.equal(escapeHtml('<script>"alert"</script>'), '&lt;script&gt;&quot;alert&quot;&lt;/script&gt;');
  const txt = htmlToPlainText('<h1>Order Confirmed</h1><p>Hi Ali,</p><a href="https://example.com/track">Track</a>');
  assert.ok(txt.includes('Order Confirmed'));
  assert.ok(txt.includes('Track (https://example.com/track)'));
});

test('formats currency dynamically and verifies HMAC unsubscribe tokens', () => {
  assert.equal(formatCurrencyAmount(120, 'USD'), '$120');
  assert.equal(formatCurrencyAmount(120, 'EUR'), '€120');
  assert.equal(formatCurrencyAmount(120, 'PKR'), 'Rs. 120');

  const secret = 'test-secret';
  const token = buildUnsubscribeToken('user@example.com', secret);
  assert.equal(verifyUnsubscribeToken('user@example.com', token, secret), true);
  assert.equal(verifyUnsubscribeToken('other@example.com', token, secret), false);
});
