import { subDays } from 'date-fns';
import type { OrderTimeHint } from './aiIntent.ts';

export interface OrderSummaryItem {
  name: string;
  quantity: number;
  price: number;
  size?: string;
  image?: string;
}

export interface OrderSummaryData {
  orderNumber: string;
  status: string;
  paymentStatus: string;
  refundReference?: string;
  refundAmount?: number;
  orderDate: string;
  estimatedDelivery?: string;
  trackingNumber?: string;
  carrier?: string;
  trackingUrl?: string;
  isDelayed: boolean;
  total: number;
  items: OrderSummaryItem[];
  shippingAddress: {
    name: string;
    street: string;
    city: string;
    province: string;
  };
}

export interface OrderSource {
  type: 'order' | 'product' | 'policy' | 'faq' | 'return';
  title: string;
  url?: string;
}

export interface OrderTrackingRecord {
  _id: unknown;
  orderNumber: string;
  user?: unknown;
  guestEmail?: string | null;
  shippingAddress?: {
    name?: string;
    email?: string | null;
    street?: string;
    city?: string;
    province?: string;
  } | null;
  status: string;
  paymentStatus: string;
  refundAmount?: number;
  createdAt: Date | string;
  estimatedDelivery?: Date | string;
  trackingNumber?: string;
  trackingCarrier?: string;
  trackingUrl?: string;
  total: number;
  notes?: string;
  statusHistory?: { status: string; timestamp?: Date | string; note?: string }[];
  items?: {
    name: string;
    quantity: number;
    price: number;
    size?: string;
    image?: string;
    product?: { images?: string[] } | unknown;
  }[];
}

export interface OrderTrackingChatResult {
  reply: string;
  intent: string;
  sources: OrderSource[];
  actionsTaken: string[];
  orderData?: OrderSummaryData;
  orderNumberContext?: string | null;
  followUpSuggestions?: string[];
  escalated: boolean;
  resolved: boolean;
}

export function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function extractOrderNumber(text: string): string | null {
  const fullMatch = text.toUpperCase().match(/\bSA-\d{4}-[A-Z0-9]{3,8}\b|\bSA-[A-Z0-9]{4,}-\w+\b/);
  if (fullMatch) return fullMatch[0];

  const bareDigitsMatch = text
    .trim()
    .match(/^(?:my\s+)?(?:order\s*(?:#|number|num|no\.?|id|ref(?:erence)?)?\s*(?:is|was|:|#|-)?\s*|#)?(\d{4,6})[.?!]*$/i);
  if (bareDigitsMatch) return bareDigitsMatch[1];

  const contextualDigitsMatch =
    text.match(
      /\b(?:order|cancel|return|refund|track|check)\s+(?:number|num|no\.?|id|ref(?:erence)?|#)?\s*(?:is|was|:|#|-)?\s*#?(\d{4,6})\b/i
    ) ||
    text.match(/\b(\d{4,6})\s+(?:ka\s+)?(?:order|status|tracking|parcel|package|delivery)\b/i) ||
    text.match(/\b(?:status|tracking)\s+(?:of|for)\s+(?:order\s*)?#?(\d{4,6})\b/i) ||
    text.match(/#(\d{4,6})\b/);

  return contextualDigitsMatch ? contextualDigitsMatch[1] : null;
}

export function buildOrderNumberQuery(orderNumber: string): Record<string, unknown> {
  const trimmed = orderNumber.trim();
  const escaped = escapeRegex(trimmed);
  if (/^\d{4,6}$/.test(trimmed)) {
    return {
      $or: [
        { orderNumber: new RegExp(`^${escaped}$`, 'i') },
        { orderNumber: new RegExp(`-${escaped}$`, 'i') },
      ],
    };
  }
  return { orderNumber: new RegExp(`^${escaped}$`, 'i') };
}

export function isOrderOwnedByCustomer(
  order: {
    user?: unknown;
    guestEmail?: string | null;
    shippingAddress?: { email?: string | null } | null;
  },
  userId?: string,
  userEmail?: string
): boolean {
  const normalizedEmail = userEmail?.trim().toLowerCase();
  const orderUserId =
    order.user && typeof order.user === 'object' && '_id' in order.user
      ? String((order.user as { _id: unknown })._id)
      : order.user
        ? String(order.user)
        : undefined;
  const orderGuestEmail = order.guestEmail?.trim().toLowerCase();
  const orderShipEmail = order.shippingAddress?.email?.trim().toLowerCase();

  if (userId) {
    if (orderUserId && orderUserId === userId) return true;
    if (normalizedEmail && (orderGuestEmail === normalizedEmail || orderShipEmail === normalizedEmail)) {
      return true;
    }
    return false;
  }

  // Guest: require verified email matching the order; orderNumber alone is never sufficient
  if (!normalizedEmail) return false;
  return orderGuestEmail === normalizedEmail || orderShipEmail === normalizedEmail;
}

export function sanitizeTrackingUrl(url?: string | null): string | undefined {
  if (!url || typeof url !== 'string') return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  if (/^https?:\/\/localhost(?::\d+)?\//i.test(trimmed)) {
    return trimmed.replace(/^https?:\/\/localhost(?::\d+)?/i, '');
  }
  if (/^https?:\/\/localhost(?::\d+)?$/i.test(trimmed)) {
    return undefined;
  }
  if (trimmed.startsWith('/') || /^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}

export function formatOrderSummary(order: OrderTrackingRecord): OrderSummaryData {
  const now = new Date();
  const isDelayed = Boolean(
    order.estimatedDelivery &&
      new Date(order.estimatedDelivery) < now &&
      !['delivered', 'cancelled', 'refunded'].includes(order.status)
  );
  return {
    orderNumber: order.orderNumber,
    status: order.status,
    paymentStatus: order.paymentStatus,
    refundAmount: order.refundAmount,
    orderDate: new Date(order.createdAt).toDateString(),
    estimatedDelivery: order.estimatedDelivery
      ? new Date(order.estimatedDelivery).toDateString()
      : undefined,
    trackingNumber: order.trackingNumber,
    carrier: order.trackingCarrier,
    trackingUrl: sanitizeTrackingUrl(order.trackingUrl),
    isDelayed,
    total: order.total,
    items: (order.items || []).map((i) => {
      const prodObj =
        i.product && typeof i.product === 'object' && 'images' in i.product
          ? (i.product as { images?: string[] })
          : null;
      return {
        name: i.name,
        quantity: i.quantity,
        price: i.price,
        size: i.size,
        image: i.image || prodObj?.images?.[0] || undefined,
      };
    }),
    shippingAddress: {
      name: order.shippingAddress?.name || '',
      street: order.shippingAddress?.street || '',
      city: order.shippingAddress?.city || '',
      province: order.shippingAddress?.province || '',
    },
  };
}

export type AuthorizedOrderToolResult =
  | { kind: 'ok'; order: OrderTrackingRecord; toolName: 'get_order_tracking' | 'get_order_details' }
  | { kind: 'multiple'; orders: OrderTrackingRecord[]; toolName: 'get_order_tracking' | 'get_order_details' }
  | { kind: 'multiple_unverified'; orderReference: string; toolName: 'get_order_tracking' | 'get_order_details' }
  | { kind: 'need_order_or_login'; toolName: 'get_order_tracking' | 'get_order_details' }
  | { kind: 'need_verification'; orderNumber: string; toolName: 'get_order_tracking' | 'get_order_details' }
  | { kind: 'unauthorized'; orderNumber: string; toolName: 'get_order_tracking' | 'get_order_details' }
  | { kind: 'not_found'; queryLabel?: string; toolName: 'get_order_tracking' | 'get_order_details' };

export interface OrderLookupStore {
  findByReference(orderNumber: string): Promise<OrderTrackingRecord[]>;
  findByCustomer(filter: { userId?: string; userEmail?: string; limit?: number }): Promise<OrderTrackingRecord[]>;
}

export async function executeAuthorizedOrderToolWithStore(
  params: {
    toolName: 'get_order_tracking' | 'get_order_details';
    orderNumber?: string | null;
    timeHint?: OrderTimeHint;
    selectionIndex?: number;
    userId?: string;
    userEmail?: string;
    preferActive?: boolean;
  },
  store: OrderLookupStore
): Promise<AuthorizedOrderToolResult> {
  const { toolName, orderNumber, timeHint, selectionIndex, userId, userEmail, preferActive } = params;

  if (orderNumber) {
    const cleanRef = orderNumber.trim();
    const matches = await store.findByReference(cleanRef);

    if (userId) {
      const ownedMatches = matches.filter((o) => isOrderOwnedByCustomer(o, userId, userEmail));
      if (ownedMatches.length === 1) {
        return { kind: 'ok', order: ownedMatches[0], toolName };
      }
      if (ownedMatches.length > 1) {
        return { kind: 'multiple', orders: ownedMatches, toolName };
      }
      return { kind: 'not_found', queryLabel: cleanRef, toolName };
    }

    // Guest customer flow
    if (matches.length === 0) {
      return { kind: 'not_found', queryLabel: cleanRef, toolName };
    }

    if (!userEmail) {
      if (matches.length > 1) {
        return { kind: 'multiple_unverified', orderReference: cleanRef, toolName };
      }
      return { kind: 'need_verification', orderNumber: cleanRef, toolName };
    }

    const ownedMatches = matches.filter((o) => isOrderOwnedByCustomer(o, undefined, userEmail));
    if (ownedMatches.length === 1) {
      return { kind: 'ok', order: ownedMatches[0], toolName };
    }
    if (ownedMatches.length > 1) {
      return { kind: 'multiple', orders: ownedMatches, toolName };
    }
    return { kind: 'unauthorized', orderNumber: cleanRef, toolName };
  }

  if (!userId && !userEmail) {
    return { kind: 'need_order_or_login', toolName };
  }

  const customerOrders = await store.findByCustomer({ userId, userEmail, limit: 6 });

  if (customerOrders.length === 0) {
    return { kind: 'not_found', queryLabel: 'your account', toolName };
  }

  if (selectionIndex && selectionIndex >= 1 && selectionIndex <= customerOrders.length) {
    return { kind: 'ok', order: customerOrders[selectionIndex - 1], toolName };
  }

  if (timeHint === 'yesterday') {
    const yesterday = subDays(new Date(), 1);
    const yDateStr = yesterday.toDateString();
    const yOrder = customerOrders.find((o) => new Date(o.createdAt).toDateString() === yDateStr);
    if (yOrder) return { kind: 'ok', order: yOrder, toolName };
  }

  if (timeHint === 'today') {
    const todayStr = new Date().toDateString();
    const tOrder = customerOrders.find((o) => new Date(o.createdAt).toDateString() === todayStr);
    if (tOrder) return { kind: 'ok', order: tOrder, toolName };
  }

  if (customerOrders.length === 1 || timeHint === 'latest' || timeHint === 'recent') {
    return { kind: 'ok', order: customerOrders[0], toolName };
  }

  if (preferActive) {
    const activeOrders = customerOrders.filter((o) =>
      ['shipped', 'processing', 'confirmed', 'pending'].includes(o.status)
    );
    if (activeOrders.length === 1) {
      return { kind: 'ok', order: activeOrders[0], toolName };
    }
  }

  return { kind: 'multiple', orders: customerOrders, toolName };
}

export function buildOrderToolChatResult(params: {
  toolResult: AuthorizedOrderToolResult;
  sources: OrderSource[];
  actionsTaken: string[];
  queryContext?: string | null;
}): OrderTrackingChatResult {
  const { toolResult, sources, actionsTaken, queryContext } = params;
  actionsTaken.push(`tool:${toolResult.toolName}`);

  if (toolResult.kind === 'need_order_or_login') {
    actionsTaken.push('awaiting_order_for_tracking');
    return {
      reply:
        'I can check your order and courier delivery status right away! Please share your **Order Number**, or sign in to your account.',
      intent: 'order_tracking',
      sources: [],
      actionsTaken,
      followUpSuggestions: ['Talk to support specialist'],
      escalated: false,
      resolved: false,
    };
  }

  if (toolResult.kind === 'multiple_unverified') {
    actionsTaken.push('awaiting_email_for_order_verification');
    return {
      reply: `Multiple orders match reference **${toolResult.orderReference}**. To protect your privacy and locate the right order, please reply with your **full order number** or the **checkout email address** used for the order.`,
      intent: 'order_tracking',
      sources: [],
      actionsTaken,
      orderNumberContext: toolResult.orderReference,
      followUpSuggestions: ['Talk to support specialist'],
      escalated: false,
      resolved: false,
    };
  }

  if (toolResult.kind === 'need_verification') {
    actionsTaken.push('awaiting_email_for_order_verification');
    return {
      reply: `To protect your privacy, please sign in to your account or reply with the **checkout email address** used for order reference **${toolResult.orderNumber}** so I can verify ownership and share your order status.`,
      intent: 'order_tracking',
      sources: [],
      actionsTaken,
      orderNumberContext: toolResult.orderNumber,
      followUpSuggestions: ['Talk to support specialist'],
      escalated: false,
      resolved: false,
    };
  }

  if (toolResult.kind === 'unauthorized') {
    actionsTaken.push('awaiting_email_for_order_verification');
    return {
      reply: `I couldn't verify ownership for order reference **${toolResult.orderNumber}** with that email address. Please reply with the **checkout email address** used to place the order, or sign in to your account.`,
      intent: 'order_tracking',
      sources: [],
      actionsTaken: [...actionsTaken, `unauthorized_order_lookup:${toolResult.orderNumber}`],
      orderNumberContext: toolResult.orderNumber,
      followUpSuggestions: ['Talk to support specialist'],
      escalated: false,
      resolved: false,
    };
  }

  if (toolResult.kind === 'not_found') {
    actionsTaken.push('awaiting_order_for_tracking');
    return {
      reply: `I couldn't find an order matching **${toolResult.queryLabel || queryContext || 'your account'}**. Please double-check your order number from your confirmation email and share the correct reference.`,
      intent: 'order_tracking',
      sources: [],
      actionsTaken,
      orderNumberContext: null,
      followUpSuggestions: ['Talk to support specialist'],
      escalated: false,
      resolved: false,
    };
  }

  if (toolResult.kind === 'multiple') {
    actionsTaken.push('awaiting_order_selection');
    const orderLines = toolResult.orders
      .slice(0, 4)
      .map(
        (o) =>
          `• **${o.orderNumber}** — ${o.status.toUpperCase()} ($${o.total.toLocaleString()}, placed ${new Date(o.createdAt).toDateString()})`
      )
      .join('\n');
    return {
      reply: `I found **${toolResult.orders.length}** matching orders on your account. Which one would you like me to check?\n\n${orderLines}`,
      intent: 'order_tracking',
      sources: [],
      actionsTaken,
      followUpSuggestions: toolResult.orders.slice(0, 3).map((o) => `Track ${o.orderNumber}`),
      escalated: false,
      resolved: false,
    };
  }

  const order = toolResult.order;
  const summary = formatOrderSummary(order);
  actionsTaken.push(`track_order:${order.orderNumber}`);

  const orderSource: OrderSource = {
    type: 'order',
    title: `Order ${order.orderNumber}`,
    ...(summary.trackingUrl ? { url: summary.trackingUrl } : {}),
  };
  const orderSources = [...sources.filter((s) => s.type === 'order'), orderSource];

  let reply = '';
  if (summary.paymentStatus === 'failed') {
    const declineNote =
      [...(order.statusHistory || [])].reverse().find((h) => /declined|failed/i.test(h.note || ''))?.note ||
      'Payment was declined or not completed.';
    reply = `Order **${summary.orderNumber}**: ${declineNote} No charge was captured.`;
  } else if (summary.isDelayed) {
    const trackingNote = summary.trackingNumber
      ? ` (**Tracking:** \`${summary.trackingNumber}\`, ${summary.carrier || 'UPS Express'})`
      : '';
    reply =
      `Order **${summary.orderNumber}** is currently **${summary.status.toUpperCase()}**${trackingNote}.\n\n` +
      `${order.notes ? `**Delay Reason:** ${order.notes}\n\n` : ''}` +
      `Would you like me to **escalate this to our support team** for priority courier follow-up?`;
  } else if (toolResult.toolName === 'get_order_details') {
    const itemLines = summary.items
      .map((i) => `• ${i.name}${i.size ? ` (${i.size})` : ''} × ${i.quantity} — $${(i.price * i.quantity).toLocaleString()}`)
      .join('\n');
    const trackingNote = summary.trackingNumber
      ? `\n• **Tracking:** \`${summary.trackingNumber}\` (${summary.carrier || 'UPS Express'})`
      : '';
    const etaNote = summary.estimatedDelivery ? `\n• **Expected Delivery:** ${summary.estimatedDelivery}` : '';
    reply =
      `**Order ${summary.orderNumber}** — **${summary.status.toUpperCase()}** (Payment: **${summary.paymentStatus.toUpperCase()}**, Total: **$${summary.total.toLocaleString()}**)` +
      `${trackingNote}${etaNote}${itemLines ? `\n\n${itemLines}` : ''}`;
  } else {
    const etaNote = summary.estimatedDelivery ? ` · **Expected Delivery:** ${summary.estimatedDelivery}` : '';
    const trackingNote = summary.trackingNumber
      ? ` · **Tracking:** \`${summary.trackingNumber}\` (${summary.carrier || 'UPS Express'})`
      : '';
    reply = `Order **${summary.orderNumber}** is currently **${summary.status.toUpperCase()}**${trackingNote}${etaNote}.`;
  }

  return {
    reply,
    intent: 'order_tracking',
    sources: orderSources,
    actionsTaken,
    orderData: summary,
    orderNumberContext: order.orderNumber,
    followUpSuggestions:
      summary.status === 'delivered'
        ? [`Return order ${summary.orderNumber}`, 'Track another order']
        : summary.isDelayed
          ? ['Escalate to support team', 'Track another order']
          : ['pending', 'confirmed'].includes(summary.status)
            ? ['Change delivery address', `Cancel order ${summary.orderNumber}`]
            : ['Track another order', 'Talk to support specialist'],
    escalated: false,
    resolved: true,
  };
}
