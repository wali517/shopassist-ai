import assert from 'node:assert/strict';
import test from 'node:test';
import {
  extractOrderNumber,
  buildOrderNumberQuery,
  isOrderOwnedByCustomer,
  executeAuthorizedOrderToolWithStore,
  buildOrderToolChatResult,
  sanitizeTrackingUrl,
} from '../.test-dist/orderTracking.js';
import {
  isOrderStatusOrTrackingIntent,
  selectOrderToolName,
} from '../.test-dist/aiIntent.js';

function createMockStore(orders) {
  return {
    async findByReference(orderNumber) {
      const query = buildOrderNumberQuery(orderNumber);
      const regexes = query.$or
        ? query.$or.map((c) => c.orderNumber)
        : [query.orderNumber];
      return orders.filter((o) => regexes.some((re) => re.test(o.orderNumber)));
    },
    async findByCustomer({ userId, userEmail, limit = 6 }) {
      return orders
        .filter((o) => isOrderOwnedByCustomer(o, userId, userEmail))
        .slice(0, limit);
    },
  };
}

const SAMPLE_ORDERS = [
  {
    _id: 'ord_1',
    orderNumber: 'SA-2026-7401',
    user: 'user_ayesha',
    guestEmail: 'ayesha@example.com',
    shippingAddress: {
      name: 'Ayesha Khan',
      email: 'ayesha@example.com',
      street: '124 Mercer Street',
      city: 'New York',
      province: 'NY',
    },
    status: 'shipped',
    paymentStatus: 'paid',
    createdAt: new Date('2026-11-28T10:00:00Z'),
    estimatedDelivery: new Date('2026-12-20T10:00:00Z'),
    trackingNumber: 'UPS-US-740199',
    trackingCarrier: 'UPS Express',
    trackingUrl: '/track-order?order=SA-2026-7401',
    total: 120,
    items: [{ name: 'Khaddar 3PC Suit', quantity: 1, price: 120, size: 'M' }],
    statusHistory: [{ status: 'shipped', note: 'Dispatched via UPS Express' }],
  },
  {
    _id: 'ord_2',
    orderNumber: 'SA-2026-1002',
    user: 'user_ayesha',
    guestEmail: 'ayesha@example.com',
    shippingAddress: {
      name: 'Ayesha Khan',
      email: 'ayesha@example.com',
      street: '124 Mercer Street',
      city: 'New York',
      province: 'NY',
    },
    status: 'delivered',
    paymentStatus: 'paid',
    createdAt: new Date('2026-11-20T10:00:00Z'),
    trackingNumber: 'UPS-US-7731044',
    trackingCarrier: 'UPS Express',
    // Intentionally no trackingUrl to verify we don't fabricate one
    total: 32,
    items: [{ name: 'Embroidered Marina Jacket', quantity: 1, price: 32, size: 'M' }],
    statusHistory: [],
  },
];

test('preserves exact customer input without fabricating SA-YYYY-XXXX', () => {
  assert.equal(extractOrderNumber('7401'), '7401');
  assert.equal(extractOrderNumber('Check order 7401.'), '7401');
  assert.equal(extractOrderNumber('Order 7401 ka status batao.'), '7401');
  assert.equal(extractOrderNumber('7401 ka status batao'), '7401');
  assert.equal(extractOrderNumber('SA-2026-7401'), 'SA-2026-7401');
});

test('recognizes all required tracking and status phrasings', () => {
  const required = [
    'How can I track my order?',
    'Please tell me the status of my order.',
    'My order has not arrived yet. Can you check it?',
    'Where is my package?',
    "I still haven't received my delivery.",
    'Can you tell me when my order will arrive?',
    'Check order 7401.',
    'Order 7401 ka status batao.',
    'Mera parcel abhi tak nahi aya.',
  ];
  for (const msg of required) {
    assert.equal(
      isOrderStatusOrTrackingIntent(msg),
      true,
      `Expected "${msg}" to be recognized as order tracking/status intent`
    );
  }
});

test('Test A — Authenticated customer tracks 7401 without unnecessary email prompt', async () => {
  const store = createMockStore(SAMPLE_ORDERS);
  const toolResult = await executeAuthorizedOrderToolWithStore(
    {
      toolName: selectOrderToolName('7401'),
      orderNumber: extractOrderNumber('7401'),
      userId: 'user_ayesha',
      userEmail: 'ayesha@example.com',
    },
    store
  );
  assert.equal(toolResult.kind, 'ok');
  const chatResult = buildOrderToolChatResult({
    toolResult,
    sources: [],
    actionsTaken: [],
    queryContext: '7401',
  });
  assert.equal(chatResult.resolved, true);
  assert.equal(chatResult.orderData?.orderNumber, 'SA-2026-7401');
  assert.equal(chatResult.orderData?.trackingNumber, 'UPS-US-740199');
  assert.match(chatResult.reply, /SA-2026-7401/);
  assert.match(chatResult.reply, /SHIPPED/);
  assert.doesNotMatch(chatResult.reply, /checkout email/i);
});

test('Test B — Guest customer preserves 7401, verifies email, and receives real tracking', async () => {
  const store = createMockStore(SAMPLE_ORDERS);

  // Step 1: Guest provides 7401 without email
  const step1Tool = await executeAuthorizedOrderToolWithStore(
    {
      toolName: 'get_order_tracking',
      orderNumber: extractOrderNumber('7401'),
    },
    store
  );
  assert.equal(step1Tool.kind, 'need_verification');
  assert.equal(step1Tool.orderNumber, '7401');
  const step1Chat = buildOrderToolChatResult({
    toolResult: step1Tool,
    sources: [],
    actionsTaken: [],
    queryContext: '7401',
  });
  // Must NOT invent/leak SA-2026-7401 before verification
  assert.doesNotMatch(step1Chat.reply, /SA-2026-7401/);
  assert.match(step1Chat.reply, /7401/);
  assert.match(step1Chat.reply, /checkout email/i);
  assert.equal(step1Chat.orderNumberContext, '7401');
  assert.equal(step1Chat.sources.length, 0);

  // Step 2: Guest replies with correct checkout email using preserved orderNumberContext
  const step2Tool = await executeAuthorizedOrderToolWithStore(
    {
      toolName: 'get_order_tracking',
      orderNumber: step1Chat.orderNumberContext,
      userEmail: 'ayesha@example.com',
    },
    store
  );
  assert.equal(step2Tool.kind, 'ok');
  const step2Chat = buildOrderToolChatResult({
    toolResult: step2Tool,
    sources: [],
    actionsTaken: [],
    queryContext: step1Chat.orderNumberContext,
  });
  assert.equal(step2Chat.resolved, true);
  assert.equal(step2Chat.orderData?.orderNumber, 'SA-2026-7401');
  assert.match(step2Chat.reply, /UPS-US-740199/);
});

test('Test C — Incorrect email does not reveal private order details', async () => {
  const store = createMockStore(SAMPLE_ORDERS);
  const toolResult = await executeAuthorizedOrderToolWithStore(
    {
      toolName: 'get_order_tracking',
      orderNumber: '7401',
      userEmail: 'wrong@example.com',
    },
    store
  );
  assert.equal(toolResult.kind, 'unauthorized');
  const chatResult = buildOrderToolChatResult({
    toolResult,
    sources: [],
    actionsTaken: [],
    queryContext: '7401',
  });
  assert.equal(chatResult.resolved, false);
  assert.equal(chatResult.orderData, undefined);
  assert.doesNotMatch(chatResult.reply, /SA-2026-7401/);
  assert.doesNotMatch(chatResult.reply, /UPS-US-740199/);
  assert.doesNotMatch(chatResult.reply, /Mercer Street/);
  assert.equal(chatResult.sources.length, 0);
});

test('Test D — Unknown order does not construct fake order number and asks for correct reference', async () => {
  const store = createMockStore(SAMPLE_ORDERS);
  const toolResult = await executeAuthorizedOrderToolWithStore(
    {
      toolName: 'get_order_tracking',
      orderNumber: '9999',
    },
    store
  );
  assert.equal(toolResult.kind, 'not_found');
  const chatResult = buildOrderToolChatResult({
    toolResult,
    sources: [],
    actionsTaken: [],
    queryContext: '9999',
  });
  assert.equal(chatResult.resolved, false);
  assert.match(chatResult.reply, /9999/);
  assert.doesNotMatch(chatResult.reply, /SA-2026-9999/);
  assert.equal(chatResult.sources.length, 0);
});

test('Test E — Multiple matching orders do not arbitrarily select one', async () => {
  const duplicateOrders = [
    ...SAMPLE_ORDERS,
    {
      ...SAMPLE_ORDERS[0],
      _id: 'ord_dup',
      orderNumber: 'SA-2025-7401',
      user: 'user_other',
      guestEmail: 'other@example.com',
      shippingAddress: { name: 'Other', email: 'other@example.com', street: '1 Main', city: 'LA', province: 'CA' },
    },
  ];
  const store = createMockStore(duplicateOrders);

  // Guest with ambiguous 7401
  const guestResult = await executeAuthorizedOrderToolWithStore(
    { toolName: 'get_order_tracking', orderNumber: '7401' },
    store
  );
  assert.equal(guestResult.kind, 'multiple_unverified');
  const guestChat = buildOrderToolChatResult({
    toolResult: guestResult,
    sources: [],
    actionsTaken: [],
    queryContext: '7401',
  });
  assert.doesNotMatch(guestChat.reply, /SA-2026-7401/);
  assert.doesNotMatch(guestChat.reply, /SA-2025-7401/);
  assert.match(guestChat.reply, /Multiple orders match/i);

  // Authenticated user whose own account uniquely owns SA-2026-7401
  const authResult = await executeAuthorizedOrderToolWithStore(
    {
      toolName: 'get_order_tracking',
      orderNumber: '7401',
      userId: 'user_ayesha',
      userEmail: 'ayesha@example.com',
    },
    store
  );
  assert.equal(authResult.kind, 'ok');
  assert.equal(authResult.order.orderNumber, 'SA-2026-7401');
});

test('Test F — Source citation cites actual order and never cites Shipping Policy', async () => {
  const store = createMockStore(SAMPLE_ORDERS);

  // Order with trackingUrl
  const resWithUrl = await executeAuthorizedOrderToolWithStore(
    { toolName: 'get_order_tracking', orderNumber: '7401', userId: 'user_ayesha' },
    store
  );
  const chatWithUrl = buildOrderToolChatResult({ toolResult: resWithUrl, sources: [], actionsTaken: [] });
  assert.equal(chatWithUrl.sources.length, 1);
  assert.equal(chatWithUrl.sources[0].type, 'order');
  assert.equal(chatWithUrl.sources[0].title, 'Order SA-2026-7401');
  assert.equal(chatWithUrl.sources[0].url, '/track-order?order=SA-2026-7401');
  assert.equal(chatWithUrl.sources.some((s) => /shipping policy/i.test(s.title)), false);

  // Order without trackingUrl does not fabricate a URL
  const resNoUrl = await executeAuthorizedOrderToolWithStore(
    { toolName: 'get_order_tracking', orderNumber: 'SA-2026-1002', userId: 'user_ayesha' },
    store
  );
  const chatNoUrl = buildOrderToolChatResult({ toolResult: resNoUrl, sources: [], actionsTaken: [] });
  assert.equal(chatNoUrl.sources.length, 1);
  assert.equal(chatNoUrl.sources[0].title, 'Order SA-2026-1002');
  assert.equal(chatNoUrl.sources[0].url, undefined);

  // Localhost URLs are stripped
  assert.equal(sanitizeTrackingUrl('http://localhost:3000/track-order?order=SA-2026-7401'), '/track-order?order=SA-2026-7401');
});

test('Test G — Conversation context recognizes bare 7401 after tracking question', () => {
  assert.equal(isOrderStatusOrTrackingIntent('How can I track my order?'), true);
  assert.equal(extractOrderNumber('7401'), '7401');
});
