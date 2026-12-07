import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ORDER_TOOL_DEFINITIONS,
  extractOrderTimeAndSelectionHints,
  isOrderStatusOrTrackingIntent,
  selectOrderToolName,
  verifyOrderOwnership,
} from '../src/lib/aiIntent.ts';

const ORDER_TRACKING_PHRASINGS = [
  'PLEASE TELL ME THE STATUS OF MY ORDER',
  'PLEASE TELL ME STATUS OF MY ORDER',
  'Please tell me the status of my order.',
  'My order has not arrived yet. Can you check it?',
  'Where is my order?',
  'Can you track my order?',
  "I still haven't received my package.",
  "What's happening with my delivery?",
  'Is my order on the way?',
  'Can you tell me when my order will arrive?',
  'Where is my package?',
  'I am still waiting for my delivery.',
  'Can you see when my order will arrive?',
  'Track my recent purchase.',
  'Mera order abhi tak nahi aya.',
  'Mera parcel kahan hai?',
  'Order ka status check kar dein.',
  'Mujhe abhi tak delivery nahi mili.',
  'Order ka status bata dein.',
  'Delivery kab tak ho gi?',
  'Mera order kab ayega?',
  'Payment ho gai lekin order show nahi ho raha.',
];

test('recognizes all English and Roman Urdu order tracking/status phrasings', () => {
  for (const phrase of ORDER_TRACKING_PHRASINGS) {
    assert.equal(
      isOrderStatusOrTrackingIntent(phrase),
      true,
      `Expected "${phrase}" to resolve to order tracking/status intent`
    );
    assert.equal(
      selectOrderToolName(phrase),
      'get_order_tracking',
      `Expected "${phrase}" to select get_order_tracking tool`
    );
  }
});

test('recognizes contextual follow-up messages for order tracking', () => {
  assert.equal(
    isOrderStatusOrTrackingIntent('The one I placed yesterday.', { hasTrackingFollowUpContext: true }),
    true
  );
  assert.deepEqual(extractOrderTimeAndSelectionHints('The one I placed yesterday.'), {
    timeHint: 'yesterday',
    selectionIndex: undefined,
  });
  assert.deepEqual(extractOrderTimeAndSelectionHints('Track my recent purchase.'), {
    timeHint: 'recent',
    selectionIndex: undefined,
  });
  assert.deepEqual(extractOrderTimeAndSelectionHints('the first one'), {
    timeHint: undefined,
    selectionIndex: 1,
  });
});

test('does not falsely trigger order tracking on unrelated intents', () => {
  const unrelated = [
    'Show me Khaddar suits',
    'What is your return policy?',
    'How can I track my order?',
    'I want to order ROUGE',
    'Hello!',
    'What is 2 + 2?',
    'What is your shipping policy?',
  ];
  for (const phrase of unrelated) {
    assert.equal(
      isOrderStatusOrTrackingIntent(phrase),
      false,
      `Expected "${phrase}" NOT to trigger order tracking`
    );
  }
});

test('defines OpenAI tools get_order_details and get_order_tracking', () => {
  const toolNames = ORDER_TOOL_DEFINITIONS.map((t) =>
    t.type === 'function' ? t.function.name : ''
  );
  assert.ok(toolNames.includes('get_order_details'));
  assert.ok(toolNames.includes('get_order_tracking'));
});

test('enforces strict order ownership for authenticated users and email verification for guests', () => {
  assert.equal(
    verifyOrderOwnership({
      orderUserId: 'user_a',
      orderGuestEmail: 'a@example.com',
      sessionUserId: 'user_a',
      sessionEmail: 'a@example.com',
    }),
    'authorized'
  );
  assert.equal(
    verifyOrderOwnership({
      orderUserId: 'user_a',
      orderGuestEmail: 'a@example.com',
      sessionUserId: 'user_b',
      sessionEmail: 'b@example.com',
    }),
    'unauthorized'
  );
  assert.equal(
    verifyOrderOwnership({
      orderGuestEmail: 'guest@example.com',
      sessionUserId: null,
      guestVerificationEmail: null,
    }),
    'verify_email'
  );
  assert.equal(
    verifyOrderOwnership({
      orderGuestEmail: 'guest@example.com',
      sessionUserId: null,
      guestVerificationEmail: 'wrong@example.com',
    }),
    'unauthorized'
  );
  assert.equal(
    verifyOrderOwnership({
      orderGuestEmail: 'guest@example.com',
      sessionUserId: null,
      guestVerificationEmail: 'guest@example.com',
    }),
    'authorized'
  );
  // Order number alone must never authorize access even if no email is on file
  assert.equal(
    verifyOrderOwnership({
      orderUserId: null,
      orderGuestEmail: null,
      orderShippingEmail: null,
      sessionUserId: null,
      guestVerificationEmail: null,
    }),
    'unauthorized'
  );
  assert.equal(
    isOrderStatusOrTrackingIntent('guest@example.com', { hasTrackingFollowUpContext: true }),
    true
  );
});
