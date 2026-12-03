import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ORDER_TOOL_DEFINITIONS,
  extractOrderTimeAndSelectionHints,
  isOrderStatusOrTrackingIntent,
  parseSafeChatApiResponse,
  selectOrderToolName,
} from '../src/lib/aiIntent.ts';

const ORDER_TRACKING_PHRASINGS = [
  'PLEASE TELL ME THE STATUS OF MY ORDER',
  'PLEASE TELL ME STATUS OF MY ORDER',
  'Please tell me the status of my order.',
  'My order has not arrived yet. Can you check it?',
  "My parcel hasn't arrived.",
  'Where is my order?',
  'Can you track my order?',
  'Can you check my delivery?',
  'When will it reach me?',
  "I still haven't received my package.",
  "What's happening with my delivery?",
  'Is my order on the way?',
  'Can you tell me when my order will arrive?',
  'Where is my package?',
  'I am still waiting for my delivery.',
  'I am still waiting for my package.',
  'Can you see when my order will arrive?',
  'Track my recent purchase.',
  // Roman Urdu & mixed-language
  'Mera order abhi tak nahi aya.',
  'Mera parcel kahan hai?',
  'Order ka status check kar dein.',
  'Order ka status bata dein.',
  'Mujhe abhi tak delivery nahi mili.',
  'Kal jo order kiya tha uska kya bana?',
  // Common spelling mistakes
  'Where is my ordr statuz?',
  'My pakage has not arived yet.',
  'Check my delivry please.',
];

test('recognizes English, Roman Urdu, mixed-language, and typo order tracking phrasings', () => {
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

test('selects get_order_details when customer asks for order item details', () => {
  assert.equal(selectOrderToolName('Show me my order details'), 'get_order_details');
  assert.equal(selectOrderToolName('What did I order in my package?'), 'get_order_details');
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
  assert.deepEqual(extractOrderTimeAndSelectionHints('Kal jo order kiya tha uska kya bana?'), {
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

test('handles HTTP errors, invalid JSON, and empty AI responses safely without fabricating success', () => {
  const httpErr = parseSafeChatApiResponse(false, { success: false, error: 'Failed to process AI chat' });
  assert.equal(httpErr.ok, false);
  assert.equal(httpErr.isError, true);
  assert.equal(httpErr.content, 'Failed to process AI chat');

  const nullJson = parseSafeChatApiResponse(true, null);
  assert.equal(nullJson.ok, false);
  assert.equal(nullJson.isError, true);

  const emptyReply = parseSafeChatApiResponse(true, { success: true, reply: '   ' });
  assert.equal(emptyReply.ok, false);
  assert.equal(emptyReply.isError, true);

  const validReply = parseSafeChatApiResponse(true, {
    success: true,
    sessionId: 'chat_123',
    reply: 'Your order is confirmed.',
  });
  assert.equal(validReply.ok, true);
  assert.equal(validReply.isError, false);
  assert.equal(validReply.content, 'Your order is confirmed.');
  assert.equal(validReply.sessionId, 'chat_123');
});
