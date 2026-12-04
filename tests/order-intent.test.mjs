import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ORDER_TOOL_DEFINITIONS,
  STORE_TOOL_DEFINITIONS,
  checkOrderOwnership,
  extractOrderTimeAndSelectionHints,
  isOrderStatusOrTrackingIntent,
  selectOrderToolName,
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

test('defines OpenAI tools for orders, products, and policies', () => {
  const orderToolNames = ORDER_TOOL_DEFINITIONS.map((t) =>
    t.type === 'function' ? t.function.name : ''
  );
  assert.ok(orderToolNames.includes('get_order_details'));
  assert.ok(orderToolNames.includes('get_order_tracking'));

  const storeToolNames = STORE_TOOL_DEFINITIONS.map((t) =>
    t.type === 'function' ? t.function.name : ''
  );
  for (const expected of [
    'get_order_details',
    'get_order_tracking',
    'search_products',
    'get_product_details',
    'get_shipping_policy',
    'get_return_policy',
  ]) {
    assert.ok(storeToolNames.includes(expected), `Missing tool: ${expected}`);
  }
});

test('enforces customer ownership and guest email verification', () => {
  assert.equal(
    checkOrderOwnership({
      orderUserId: 'user_1',
      orderGuestEmail: 'alice@example.com',
      requestUserId: 'user_1',
      requestEmail: 'alice@example.com',
    }),
    'authorized'
  );
  assert.equal(
    checkOrderOwnership({
      orderUserId: 'user_1',
      orderGuestEmail: 'alice@example.com',
      requestUserId: 'user_2',
      requestEmail: 'bob@example.com',
    }),
    'unauthorized'
  );
  assert.equal(
    checkOrderOwnership({
      orderGuestEmail: 'guest@example.com',
    }),
    'need_verification'
  );
  assert.equal(
    checkOrderOwnership({
      orderGuestEmail: 'guest@example.com',
      requestEmail: 'wrong@example.com',
    }),
    'unauthorized'
  );
  assert.equal(
    checkOrderOwnership({
      orderGuestEmail: 'guest@example.com',
      requestEmail: 'guest@example.com',
    }),
    'authorized'
  );
});
