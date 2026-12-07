import { unstable_cache } from 'next/cache';
import OpenAI from 'openai';
import { addDays, differenceInDays, subDays } from 'date-fns';
import connectDB from '@/lib/mongodb';
import Order, { OrderStatus } from '@/lib/models/Order';
import Product from '@/lib/models/Product';
import Return from '@/lib/models/Return';
import Ticket from '@/lib/models/Ticket';
import Category from '@/lib/models/Category';
import StoreSettings from '@/lib/models/StoreSettings';
import StoreContent from '@/lib/models/StoreContent';
import User from '@/lib/models/User';
import { IPendingOrderDraft } from '@/lib/models/AISession';
import { matchPoliciesFromDB, getPoliciesFromDB, PolicyDocument } from '@/lib/policies';
import { sendOrderConfirmationEmail, sendOrderTrackingEmail, sendReturnEmail, sendStoreEmail } from '@/lib/email';

export interface AIProductCard {
  id: string;
  name: string;
  slug: string;
  price: number;
  comparePrice?: number;
  image: string;
  category?: string;
  stock: number;
}

export interface AIOrderSummary {
  orderNumber: string;
  status: string;
  paymentStatus: string;
  refundReference?: string;
  refundAmount?: number;
  orderDate: string;
  estimatedDelivery?: string;
  trackingNumber?: string;
  carrier?: string;
  isDelayed: boolean;
  total: number;
  items: { name: string; quantity: number; price: number; size?: string; image?: string }[];
  shippingAddress: {
    name: string;
    street: string;
    city: string;
    province: string;
  };
}

export interface AIReturnSummary {
  returnNumber: string;
  orderNumber: string;
  status: string;
  refundAmount: number;
  refundReference?: string;
  refundStatus: string;
}

export interface AISource {
  type: 'order' | 'product' | 'policy' | 'faq' | 'return';
  title: string;
  url?: string;
}

export interface AIProcessResult {
  reply: string;
  intent: string;
  sources: AISource[];
  actionsTaken: string[];
  suggestedProducts?: AIProductCard[];
  orderData?: AIOrderSummary;
  returnData?: AIReturnSummary;
  ticketNumber?: string;
  followUpSuggestions?: string[];
  pendingOrder?: IPendingOrderDraft | null;
  verifiedGuestEmail?: string;
  escalated: boolean;
  resolved: boolean;
}

interface LiveProductRecord {
  _id: unknown;
  name: string;
  slug: string;
  sku: string;
  price: number;
  comparePrice?: number;
  images: string[];
  sizes: string[];
  colors: string[];
  material?: string;
  careInstructions?: string;
  description?: string;
  shortDescription?: string;
  tags?: string[];
  stock: number;
  isFeatured?: boolean;
  isTrending?: boolean;
  badge?: string;
  soldCount?: number;
  createdAt?: Date;
  category?: { _id?: unknown; name?: string; slug?: string } | null;
}

const STOPWORDS = new Set([
  'a',
  'an',
  'and',
  'another',
  'above',
  'affordable',
  'any',
  'anything',
  'are',
  'about',
  'available',
  'below',
  'best',
  'between',
  'browse',
  'budget',
  'buy',
  'can',
  'cheap',
  'cheapest',
  'clothes',
  'clothing',
  'collection',
  'collections',
  'color',
  'colors',
  'come',
  'comes',
  'cost',
  'costliest',
  'different',
  'discount',
  'discounts',
  'discounted',
  'do',
  'does',
  'else',
  'everything',
  'expensive',
  'find',
  'for',
  'from',
  'get',
  'give',
  'good',
  'have',
  'help',
  'high',
  'higher',
  'highest',
  'how',
  'i',
  'in',
  'inexpensive',
  'is',
  'it',
  'item',
  'items',
  'kind',
  'latest',
  'least',
  'less',
  'like',
  'list',
  'looking',
  'low',
  'lower',
  'lowest',
  'many',
  'markdown',
  'max',
  'maximum',
  'me',
  'min',
  'minimum',
  'more',
  'most',
  'much',
  'my',
  'need',
  'new',
  'nice',
  'of',
  'offer',
  'offers',
  'on',
  'one',
  'ones',
  'or',
  'other',
  'outfit',
  'outfits',
  'over',
  'please',
  'popular',
  'price',
  'priced',
  'prices',
  'priciest',
  'product',
  'products',
  'range',
  'recommend',
  'recommendation',
  'recommendations',
  'sale',
  'sell',
  'shop',
  'show',
  'similar',
  'site',
  'size',
  'sizes',
  'some',
  'something',
  'special',
  'starting',
  'starts',
  'stock',
  'store',
  'stuff',
  'suggest',
  'tell',
  'than',
  'that',
  'the',
  'there',
  'these',
  'thing',
  'things',
  'this',
  'those',
  'to',
  'top',
  'trending',
  'type',
  'types',
  'under',
  'want',
  'website',
  'what',
  'whats',
  'where',
  'which',
  'wish',
  'with',
  'within',
  'would',
  'you',
  'your',
  'rs',
  'usd',
  'dollar',
  'dollars',
]);

const TYPO_MAP: Record<string, string> = {
  higest: 'highest',
  heighest: 'highest',
  highst: 'highest',
  higehst: 'highest',
  hightest: 'highest',
  highr: 'higher',
  higer: 'higher',
  lowst: 'lowest',
  lowes: 'lowest',
  lowset: 'lowest',
  lowet: 'lowest',
  lwst: 'lowest',
  lowr: 'lower',
  loer: 'lower',
  chepest: 'cheapest',
  cheapst: 'cheapest',
  chepast: 'cheapest',
  cheep: 'cheap',
  cheepest: 'cheapest',
  expensve: 'expensive',
  expansive: 'expensive',
  expensiv: 'expensive',
  expencive: 'expensive',
  expenisve: 'expensive',
  prise: 'price',
  pris: 'price',
  prce: 'price',
  pric: 'price',
  prodct: 'product',
  prodcts: 'products',
  prodcuct: 'product',
  pruduct: 'product',
  prodict: 'product',
  sutes: 'suits',
  siuts: 'suits',
  suitss: 'suits',
  sutis: 'suits',
  itms: 'items',
  itmes: 'items',
  stors: 'store',
  stor: 'store',
  khadar: 'khaddar',
  khader: 'khaddar',
  khaddr: 'khaddar',
  velvt: 'velvet',
  velvat: 'velvet',
  velvit: 'velvet',
  fragnance: 'fragrance',
  fragnances: 'fragrances',
  frangrance: 'fragrance',
  fragrence: 'fragrance',
  fragrences: 'fragrances',
  fragranc: 'fragrance',
  perfum: 'perfume',
  perfums: 'perfumes',
  parfum: 'perfume',
  parfums: 'perfumes',
  parfume: 'perfume',
  unstiched: 'unstitched',
  unstitced: 'unstitched',
  unstich: 'unstitched',
  blazr: 'blazer',
  blazzer: 'blazer',
  sweter: 'sweater',
  sweatr: 'sweater',
  cardign: 'cardigan',
  cambrich: 'cambric',
  cambrik: 'cambric',
  peshwa: 'peshwas',
  pishwas: 'peshwas',
  ordr: 'order',
  oder: 'order',
  trck: 'track',
  trak: 'track',
  trackng: 'tracking',
  traking: 'tracking',
  retun: 'return',
  retrun: 'return',
  returen: 'return',
  retrn: 'return',
  refnd: 'refund',
  refud: 'refund',
  refun: 'refund',
  delvery: 'delivery',
  delivry: 'delivery',
  delevery: 'delivery',
  adress: 'address',
  addres: 'address',
  cancle: 'cancel',
  cancell: 'cancel',
  shiping: 'shipping',
  shippng: 'shipping',
  suport: 'support',
  supprt: 'support',
  reccomend: 'recommend',
  recomend: 'recommend',
  availble: 'available',
  availabe: 'available',
  avalable: 'available',
};

const CORE_CORRECTION_WORDS = [
  'highest',
  'higher',
  'lowest',
  'lower',
  'cheapest',
  'expensive',
  'affordable',
  'product',
  'products',
  'suits',
  'fragrance',
  'fragrances',
  'perfume',
  'perfumes',
  'khaddar',
  'velvet',
  'unstitched',
  'blazer',
  'blazers',
  'sweater',
  'cardigan',
  'cambric',
  'peshwas',
  'marina',
  'dobby',
  'tracking',
  'return',
  'refund',
  'shipping',
  'delivery',
  'address',
  'cancel',
  'recommend',
  'available',
  'support',
];

const KNOWN_SAFE_WORDS = new Set([
  ...STOPWORDS,
  ...CORE_CORRECTION_WORDS,
  'suit',
  'shirt',
  'shirts',
  'dress',
  'dresses',
  'coat',
  'coats',
  'pants',
  'trousers',
  'shawl',
  'shawls',
  'jacket',
  'jackets',
  'rouge',
  'echo',
  'matcha',
  'west',
  'pret',
  'order',
  'orders',
  'track',
  'status',
  'policy',
  'policies',
  'email',
  'phone',
  'stripe',
  'payment',
  'sizes',
  'colors',
  'black',
  'white',
  'pink',
  'maroon',
  'green',
  'blue',
  'brown',
  'winter',
  'summer',
  'festive',
  'formal',
  'casual',
]);

function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 2) return 3;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const tmp = dp[j];
      dp[j] = a[i - 1] === b[j - 1] ? prev : 1 + Math.min(prev, dp[j], dp[j - 1]);
      prev = tmp;
    }
  }
  return dp[n];
}

function normalizeUserTypos(text: string): string {
  return text.replace(/\b[a-zA-Z]{4,}\b/g, (word) => {
    const low = word.toLowerCase();
    if (TYPO_MAP[low]) return TYPO_MAP[low];
    if (KNOWN_SAFE_WORDS.has(low) || low.length < 5) return word;
    const maxDist = low.length >= 8 ? 2 : 1;
    let bestWord = word;
    let bestDist = maxDist + 1;
    for (const candidate of CORE_CORRECTION_WORDS) {
      const dist = editDistance(low, candidate);
      if (dist < bestDist) {
        bestDist = dist;
        bestWord = candidate;
      }
    }
    return bestDist <= maxDist ? bestWord : word;
  });
}

function extractOrderNumber(text: string): string | null {
  const fullMatch = text.toUpperCase().match(/\bSA-\d{4}-[A-Z0-9]{3,8}\b|\bSA-[A-Z0-9]{4,}-\w+\b/);
  if (fullMatch) return fullMatch[0];
  const bareDigitsMatch = text
    .trim()
    .match(/^(?:my\s+)?(?:order\s*(?:#|number|num|no\.?|id)?\s*(?:is|was|:|#|-)?\s*|#)?(\d{4,6})[.?!]*$/i);
  if (bareDigitsMatch) return bareDigitsMatch[1];
  const contextualDigitsMatch = text.match(
    /\b(?:order|cancel|return|refund|track|check)\s+(?:number|num|no\.?|id|#)?\s*(?:is|was|:|#|-)?\s*(\d{4,6})\b/i
  );
  return contextualDigitsMatch ? contextualDigitsMatch[1] : null;
}

function extractEmailAddress(text: string): string | null {
  const match = text.match(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/);
  return match ? match[0].toLowerCase() : null;
}

function extractBudget(text: string): { max?: number; min?: number } {
  const rangeMatch = text.match(/between\s*(?:\$|usd|dollars?)?\s*([\d,]+)\s*(?:and|to|-)\s*(?:\$|usd|dollars?)?\s*([\d,]+)/i);
  if (rangeMatch) {
    const min = Number(rangeMatch[1].replace(/,/g, ''));
    const max = Number(rangeMatch[2].replace(/,/g, ''));
    if (Number.isFinite(min) && Number.isFinite(max) && max >= min) {
      return { min, max };
    }
  }
  const maxMatch =
    text.match(/(?:under|below|less than|up to|upto|budget|max|around|within)\s*(?:\$|usd|dollars?)?\s*([\d,]+)/i) ||
    text.match(/(?:\$|usd)\s*([\d,]+)\s*(?:or less|budget|max)/i);
  if (maxMatch) {
    const max = Number(maxMatch[1].replace(/,/g, ''));
    if (Number.isFinite(max) && max > 0) return { max };
  }
  const minMatch = text.match(/(?:above|over|more than|at least|minimum)\s*(?:\$|usd|dollars?)?\s*([\d,]+)/i);
  if (minMatch) {
    const min = Number(minMatch[1].replace(/,/g, ''));
    if (Number.isFinite(min) && min > 0) return { min };
  }
  return {};
}

async function lookupOrder(
  orderNumber?: string | null,
  userId?: string,
  email?: string,
  preferStatuses?: OrderStatus[],
  preferOverdue?: boolean
) {
  if (orderNumber) {
    const query = /^\d{4,6}$/.test(orderNumber.trim())
      ? { orderNumber: new RegExp(`-${orderNumber.trim()}$`, 'i') }
      : { orderNumber: new RegExp(`^${orderNumber.trim()}$`, 'i') };
    return Order.findOne(query)
      .populate('items.product', 'name slug images')
      .lean();
  }
  if (!userId && !email) return null;

  const baseFilter = userId
    ? { user: userId }
    : {
      $or: [
        { guestEmail: email!.toLowerCase() },
        { 'shippingAddress.email': email!.toLowerCase() },
      ],
    };

  if (preferStatuses && preferStatuses.length > 0) {
    if (preferOverdue) {
      const overdue = await Order.findOne({
        ...baseFilter,
        status: { $in: preferStatuses },
        estimatedDelivery: { $lt: new Date() },
      })
        .sort({ estimatedDelivery: 1 })
        .populate('items.product', 'name slug images')
        .lean();
      if (overdue) return overdue;
    }

    const preferred = await Order.findOne({
      ...baseFilter,
      status: { $in: preferStatuses },
    })
      .sort({ createdAt: -1 })
      .populate('items.product', 'name slug images')
      .lean();
    if (preferred) return preferred;
  }

  return Order.findOne(baseFilter)
    .sort({ createdAt: -1 })
    .populate('items.product', 'name slug images')
    .lean();
}

import {
  ORDER_TOOL_DEFINITIONS,
  type OrderTimeHint,
  extractOrderTimeAndSelectionHints,
  isOrderStatusOrTrackingIntent,
  selectOrderToolName,
  verifyOrderOwnership,
} from '@/lib/aiIntent';

export {
  ORDER_TOOL_DEFINITIONS,
  extractOrderTimeAndSelectionHints,
  isOrderStatusOrTrackingIntent,
  selectOrderToolName,
  verifyOrderOwnership,
};
export type { OrderTimeHint };

function getGuestVerificationEmailFromContext(
  rawMsg: string,
  history?: ChatHistoryItem[],
  persistedVerifiedEmail?: string
): string | undefined {
  return (
    extractEmailAddress(rawMsg) ||
    [...(history || [])]
      .reverse()
      .filter((h) => h.role === 'user')
      .map((h) => extractEmailAddress(h.content))
      .find(Boolean) ||
    persistedVerifiedEmail ||
    undefined
  );
}

function buildOrderVerificationFailureResult(params: {
  access: 'verify_email' | 'unauthorized';
  orderNumber: string;
  intent: string;
  sources: AISource[];
  actionsTaken: string[];
}): AIProcessResult {
  const { access, orderNumber, intent, sources, actionsTaken } = params;
  if (access === 'verify_email') {
    actionsTaken.push('awaiting_order_verification_email');
    return {
      reply: `To protect your privacy, please share the **email address** used when placing Order **${orderNumber}** (or [sign in](/auth/login) to your account) before I can share or update any order details.`,
      intent,
      sources,
      actionsTaken,
      followUpSuggestions: ['How can I track my order?', 'Talk to support specialist'],
      escalated: false,
      resolved: false,
    };
  }
  actionsTaken.push(`unauthorized_order_lookup:${orderNumber}`);
  return {
    reply: `For your security, I cannot access Order **${orderNumber}** because it does not match your signed-in account or verified email. Please sign in with the account used to place the order or verify on the [Track Order](/track-order) page.`,
    intent,
    sources,
    actionsTaken,
    followUpSuggestions: ['How can I track my order?', 'Talk to support specialist'],
    escalated: false,
    resolved: false,
  };
}

type AuthorizedOrderToolResult =
  | { kind: 'ok'; order: NonNullable<Awaited<ReturnType<typeof lookupOrder>>>; toolName: 'get_order_tracking' | 'get_order_details' }
  | { kind: 'multiple'; orders: NonNullable<Awaited<ReturnType<typeof lookupOrder>>>[]; toolName: 'get_order_tracking' | 'get_order_details' }
  | { kind: 'need_order_or_login'; toolName: 'get_order_tracking' | 'get_order_details' }
  | { kind: 'verify_email'; orderNumber: string; toolName: 'get_order_tracking' | 'get_order_details' }
  | { kind: 'unauthorized'; orderNumber: string; toolName: 'get_order_tracking' | 'get_order_details' }
  | { kind: 'not_found'; queryLabel?: string; toolName: 'get_order_tracking' | 'get_order_details' };

async function executeAuthorizedOrderTool(params: {
  toolName: 'get_order_tracking' | 'get_order_details';
  orderNumber?: string | null;
  timeHint?: OrderTimeHint;
  selectionIndex?: number;
  userId?: string;
  userEmail?: string;
  guestVerificationEmail?: string;
  preferActive?: boolean;
}): Promise<AuthorizedOrderToolResult> {
  const { toolName, orderNumber, timeHint, selectionIndex, userId, userEmail, guestVerificationEmail, preferActive } =
    params;

  if (orderNumber) {
    const order = await lookupOrder(orderNumber, userId, userEmail);
    if (!order) {
      return { kind: 'not_found', queryLabel: orderNumber, toolName };
    }
    const access = verifyOrderOwnership({
      orderUserId: order.user ? String(order.user) : null,
      orderGuestEmail: order.guestEmail,
      orderShippingEmail: order.shippingAddress?.email,
      sessionUserId: userId,
      sessionEmail: userEmail,
      guestVerificationEmail,
    });
    if (access === 'verify_email') {
      return { kind: 'verify_email', orderNumber: order.orderNumber, toolName };
    }
    if (access === 'unauthorized') {
      return { kind: 'unauthorized', orderNumber: order.orderNumber, toolName };
    }
    return { kind: 'ok', order, toolName };
  }

  if (!userId) {
    return { kind: 'need_order_or_login', toolName };
  }

  const baseFilter = userEmail
    ? {
      $or: [
        { user: userId },
        { guestEmail: userEmail.toLowerCase() },
        { 'shippingAddress.email': userEmail.toLowerCase() },
      ],
    }
    : { user: userId };

  const customerOrders = await Order.find(baseFilter)
    .sort({ createdAt: -1 })
    .limit(6)
    .populate('items.product', 'name slug images')
    .lean();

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

function buildOrderToolChatResult(params: {
  toolResult: AuthorizedOrderToolResult;
  sources: AISource[];
  actionsTaken: string[];
  queryContext?: string | null;
}): AIProcessResult {
  const { toolResult, sources, actionsTaken, queryContext } = params;
  actionsTaken.push(`tool:${toolResult.toolName}`);

  if (toolResult.kind === 'need_order_or_login') {
    actionsTaken.push('awaiting_order_for_tracking');
    return {
      reply:
        'I can check your order and courier delivery status right away! Please share your **Order Number** (such as `SA-2026-1001`), or sign in to your account.',
      intent: 'order_tracking',
      sources,
      actionsTaken,
      followUpSuggestions: ['How can I track my order?', 'View Shipping Policy', 'Talk to support specialist'],
      escalated: false,
      resolved: false,
    };
  }

  if (toolResult.kind === 'verify_email') {
    actionsTaken.push('awaiting_order_for_tracking');
    return {
      reply: `To protect your privacy, please share the **email address** used when placing Order **${toolResult.orderNumber}** (or [sign in](/auth/login) to your account) so I can show its tracking and status details.`,
      intent: 'order_tracking',
      sources,
      actionsTaken,
      followUpSuggestions: ['How can I track my order?', 'Talk to support specialist'],
      escalated: false,
      resolved: false,
    };
  }

  if (toolResult.kind === 'unauthorized') {
    return {
      reply: `For your security, I cannot display details for Order **${toolResult.orderNumber}** because it does not match your signed-in account or verified email. Please sign in with the account used to place the order or verify on the [Track Order](/track-order) page.`,
      intent: 'order_tracking',
      sources,
      actionsTaken: [...actionsTaken, `unauthorized_order_lookup:${toolResult.orderNumber}`],
      followUpSuggestions: ['How can I track my order?', 'Talk to support specialist'],
      escalated: false,
      resolved: false,
    };
  }

  if (toolResult.kind === 'not_found') {
    actionsTaken.push('awaiting_order_for_tracking');
    return {
      reply: `I couldn't find an order matching **${toolResult.queryLabel || queryContext || 'your account'}**. Please double-check the order number from your confirmation email, or open the [Track Order](/track-order) page.`,
      intent: 'order_tracking',
      sources,
      actionsTaken,
      followUpSuggestions: ['How can I track my order?', 'Talk to support specialist'],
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
      reply: `I found **${toolResult.orders.length}** recent orders on your account. Which one would you like me to check?\n\n${orderLines}`,
      intent: 'order_tracking',
      sources,
      actionsTaken,
      followUpSuggestions: toolResult.orders.slice(0, 3).map((o) => `Track ${o.orderNumber}`),
      escalated: false,
      resolved: false,
    };
  }

  const order = toolResult.order;
  const summary = formatOrderSummary(order);
  actionsTaken.push(`track_order:${order.orderNumber}`);
  sources.push({
    type: 'order',
    title: `Order ${order.orderNumber}`,
    url: `/track-order?order=${order.orderNumber}`,
  });

  let reply = '';
  if (summary.paymentStatus === 'failed') {
    const declineNote =
      [...(order.statusHistory || [])].reverse().find((h) => /declined|failed/i.test(h.note || ''))?.note ||
      'Payment was declined or not completed.';
    reply = `${declineNote} No charge was captured.`;
  } else if (summary.isDelayed) {
    reply =
      `${order.notes ? `**Delay Reason:** ${order.notes}\n\n` : ''}` +
      `Would you like me to **escalate this to our support team** for priority courier follow-up?`;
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
    sources,
    actionsTaken,
    orderData: summary,
    followUpSuggestions:
      summary.status === 'delivered'
        ? [`Return order ${summary.orderNumber}`, 'Browse Ready to Wear']
        : summary.isDelayed
          ? ['Escalate to support team', 'View Shipping Policy']
          : ['pending', 'confirmed'].includes(summary.status)
            ? ['Change delivery address', `Cancel order ${summary.orderNumber}`, 'View Return Policy']
            : ['Track another order', 'View Return Policy'],
    escalated: false,
    resolved: true,
  };
}

function formatOrderSummary(
  order: NonNullable<Awaited<ReturnType<typeof lookupOrder>>>
): AIOrderSummary {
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
    isDelayed,
    total: order.total,
    items: order.items.map((i) => ({
      name: i.name,
      quantity: i.quantity,
      price: i.price,
      size: i.size,
      image: i.image,
    })),
    shippingAddress: {
      name: order.shippingAddress.name,
      street: order.shippingAddress.street,
      city: order.shippingAddress.city,
      province: order.shippingAddress.province,
    },
  };
}

function toProductCard(p: LiveProductRecord): AIProductCard {
  return {
    id: String(p._id),
    name: p.name,
    slug: p.slug,
    price: p.price,
    comparePrice: p.comparePrice,
    image: p.images?.[0] || '',
    category: p.category?.name,
    stock: p.stock,
  };
}

function resolveReferencedProductsFromHistory(
  products: LiveProductRecord[],
  history?: ChatHistoryItem[]
): LiveProductRecord[] {
  if (!history || history.length === 0) return [];
  for (let i = history.length - 1; i >= 0; i--) {
    const item = history[i];
    const acts = item.actionsTaken || [];
    if (
      item.role === 'assistant' &&
      (acts.includes('general_unconfigured_llm') ||
        acts.includes('general_accurate_reply') ||
        acts.includes('catalog_positive_alternatives'))
    ) {
      continue;
    }
    const slugAction = acts.find((a) => a.startsWith('suggested_slugs:'));
    if (slugAction) {
      const slugs = slugAction.replace('suggested_slugs:', '').split(',').filter(Boolean);
      const matched = slugs
        .map((s) => products.find((p) => p.slug === s))
        .filter((p): p is LiveProductRecord => Boolean(p));
      if (matched.length > 0) return matched;
    }
    const contentLower = item.content.toLowerCase();
    const textMatches = products.filter(
      (p) => contentLower.includes(p.name.toLowerCase()) || contentLower.includes(p.sku.toLowerCase())
    );
    if (textMatches.length > 0) return textMatches;
  }
  return [];
}

function resolveReferencedProductFromHistory(
  products: LiveProductRecord[],
  history?: ChatHistoryItem[]
): LiveProductRecord | null {
  return resolveReferencedProductsFromHistory(products, history)[0] || null;
}

function searchCatalogProducts(
  query: string,
  allProducts: LiveProductRecord[],
  categories: { _id: unknown; name: string; slug: string }[],
  history?: { role: 'user' | 'assistant'; content: string }[]
): {
  matches: LiveProductRecord[];
  exactFollowUpMatch?: LiveProductRecord | null;
  specificSearchMissed: boolean;
  budget: { min?: number; max?: number };
  saleRequested: boolean;
  wantsCheapest: boolean;
  wantsMostExpensive: boolean;
} {
  const q = query.toLowerCase().trim();
  const budget = extractBudget(query);
  const saleRequested = /\b(on sale|sale items?|discounts?|discounted?|special offer|offers?|50% off|25% off|markdown)\b/i.test(q);
  const wantsCheapest = /\b(cheapest|lowest(?:\s+pric(?:e|ed|es))?|lower\s+pric(?:e|ed|es)|low\s+pric(?:e|ed|es)|low\s+cost|most\s+affordable|affordable|least\s+expensive|inexpensive|budget\s+friendly|min(?:imum)?\s+pric(?:e|ed)|starting\s+pric(?:e|ed))\b/i.test(q);
  const wantsMostExpensive = /\b(most\s+expensive|highest(?:\s+pric(?:e|ed|es))?|higher\s+pric(?:e|ed|es)|high\s+pric(?:e|ed|es)|priciest|costliest|expensive|top\s+pric(?:e|ed)|max(?:imum)?\s+pric(?:e|ed)|luxury)\b/i.test(q);
  const wantsNewest = /\b(new in|new arrivals?|latest|newest)\b/i.test(q);
  const wantsTrending = /\b(trending|popular|best sellers?|bestselling|top rated)\b/i.test(q);

  // Follow-up pronoun resolution ("what sizes does it come in?", "is it in stock?")
  // Guard against store-level phrases ("this store", "this website") and explicit search/sort requests
  const qWithoutStoreRefs = q.replace(/\b(?:this|that)\s+(?:store|website|site|shop|brand|catalog|category|collection)\b/g, '');
  const hasExplicitSearchIntent =
    wantsCheapest ||
    wantsMostExpensive ||
    wantsNewest ||
    wantsTrending ||
    saleRequested ||
    budget.max !== undefined ||
    budget.min !== undefined ||
    /\b(suits?|fragrances?|perfumes?|khaddar|velvet|marina|dobby|cambric|blazers?|coats?|sweaters?|cardigans?|shirts?|tops?|pants|trousers?|dresses?|peshwas|shawls?|ready to wear|unstitched|west|all|list|recommend|suggest|cheapest|expensive)\b/i.test(
      qWithoutStoreRefs
    );
  const isFollowUpPronoun =
    !hasExplicitSearchIntent &&
    /\b(it|this product|this item|this one|this suit|this outfit|that product|that item|that one|that outfit|first one)\b/i.test(
      qWithoutStoreRefs
    );
  if (isFollowUpPronoun && history && history.length > 0) {
    const prevProduct = resolveReferencedProductFromHistory(allProducts, history);
    if (prevProduct) {
      return {
        matches: [prevProduct],
        exactFollowUpMatch: prevProduct,
        specificSearchMissed: false,
        budget,
        saleRequested,
        wantsCheapest,
        wantsMostExpensive,
      };
    }
  }

  let pool = allProducts.filter((p) => p.stock > 0);
  if (budget.max !== undefined) pool = pool.filter((p) => p.price <= budget.max!);
  if (budget.min !== undefined) pool = pool.filter((p) => p.price >= budget.min!);
  if (saleRequested) pool = pool.filter((p) => Boolean(p.comparePrice && p.comparePrice > p.price));

  // Direct SKU match
  const skuMatch = pool.find((p) => q.includes(p.sku.toLowerCase()));
  if (skuMatch) {
    return {
      matches: [skuMatch],
      specificSearchMissed: false,
      budget,
      saleRequested,
      wantsCheapest,
      wantsMostExpensive,
    };
  }

  // Category detection (strict whole-word boundaries so "lowest" never matches "west")
  const matchedCat = categories.find((c) => {
    const cName = c.name.toLowerCase();
    const cSlug = c.slug.toLowerCase();
    const nameRe = new RegExp(`\\b${cName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    const slugRe = new RegExp(`\\b${cSlug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    if (nameRe.test(q) || slugRe.test(q)) return true;
    if (cSlug === 'ready-to-wear' && /\b(rtw|pret|peshwas|marina|dobby|velvet suit|bedford)\b/i.test(q)) {
      return true;
    }
    if (cSlug === 'fragrances' && /\b(fragrances?|perfumes?|scents?|edp|mists?)\b/i.test(q)) {
      return true;
    }
    if (cSlug === 'west' && /\b(west|western|blazers?|coats?|sweaters?|cardigans?|knitwear)\b/i.test(q)) {
      return true;
    }
    if (cSlug === 'unstitched' && /\b(unstitched|3pc|3-piece|2-piece fabric|cotton satin)\b/i.test(q)) {
      return true;
    }
    return false;
  });

  if (matchedCat) {
    pool = pool.filter(
      (p) => String(p.category?._id || '') === String(matchedCat._id) || p.category?.slug === matchedCat.slug
    );
  }

  // Extract meaningful search tokens from query (excluding stopwords, numbers tied to budget, and matched category words)
  const rawTokens = q
    .replace(/['’]s\b/g, '')
    .replace(/(\d),(\d)/g, '$1$2')
    .replace(/[^a-z0-9.\-\s]/g, ' ')
    .split(/\s+/)
    .map((tok) => tok.replace(/^\.+|\.+$/g, ''))
    .filter((tok) => tok.length >= 2 && !STOPWORDS.has(tok) && !/^\d+$/.test(tok));

  const catTokens = new Set(
    matchedCat
      ? [
        matchedCat.slug,
        ...matchedCat.name.toLowerCase().split(/\s+/),
        'rtw',
        'pret',
        'fragrance',
        'fragrances',
        'perfume',
        'perfumes',
        'scent',
        'scents',
        'western',
        'knitwear',
        'unstitched',
      ]
      : []
  );
  const searchTokens = rawTokens.filter((t) => !catTokens.has(t));

  // Score every candidate in pool dynamically against real catalog fields using exact whole-word plural matching
  const scored = pool.map((p) => {
    const nameLower = p.name.toLowerCase();
    const primaryHaystack = [
      p.name,
      p.sku,
      p.slug,
      p.category?.name || '',
      p.material || '',
      ...(p.tags || []),
      ...(p.colors || []),
      ...(p.sizes || []),
    ]
      .join(' ')
      .toLowerCase();
    const descHaystack = [p.shortDescription || '', p.description || ''].join(' ').toLowerCase();

    let score = 0;
    if (q.includes(nameLower)) score += 100;

    let matchedTokenCount = 0;
    let primaryMatchCount = 0;
    for (const tok of searchTokens) {
      const singular = tok.endsWith('s') && tok.length > 3 ? tok.slice(0, -1) : tok;
      const escaped = singular.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const wordRe = new RegExp(`\\b${escaped}(?:s|es)?\\b`, 'i');
      if (wordRe.test(nameLower)) {
        score += 12;
        matchedTokenCount++;
        primaryMatchCount++;
      } else if (wordRe.test(primaryHaystack)) {
        score += 8;
        matchedTokenCount++;
        primaryMatchCount++;
      } else if (wordRe.test(descHaystack)) {
        score += 3;
        matchedTokenCount++;
      } else if (
        (/\b(wedding|party|eid|ceremony|occasion)\b/i.test(tok) &&
          /\b(festive|embroidered|velvet|peshwas|dobby|khaddar)\b/i.test(primaryHaystack + ' ' + descHaystack)) ||
        (/\b(office|work|college|university)\b/i.test(tok) &&
          /\b(shirt|blazer|cambric|bedford|sweater)\b/i.test(primaryHaystack + ' ' + descHaystack)) ||
        (/\b(gift|present)\b/i.test(tok) &&
          /\b(fragrance|perfume|mist|shawl|velvet)\b/i.test(primaryHaystack + ' ' + descHaystack)) ||
        (/\b(cold|cozy)\b/i.test(tok) &&
          /\b(winter|khaddar|velvet|sweater|cardigan|coat)\b/i.test(primaryHaystack + ' ' + descHaystack))
      ) {
        score += 6;
        matchedTokenCount++;
        primaryMatchCount++;
      }
    }

    if (p.isFeatured) score += 0.5;
    if (p.isTrending) score += 0.3;
    return { product: p, score, matchedTokenCount, primaryMatchCount };
  });

  let results: LiveProductRecord[];
  let specificSearchMissed = false;

  if (searchTokens.length > 0) {
    const anyPrimaryMatch = scored.some((s) => s.primaryMatchCount > 0);
    const matchedEntries = scored
      .filter((s) => s.matchedTokenCount > 0 && (!anyPrimaryMatch || s.primaryMatchCount > 0))
      .sort((a, b) => {
        if (b.matchedTokenCount !== a.matchedTokenCount) {
          return b.matchedTokenCount - a.matchedTokenCount;
        }
        if (wantsCheapest) return a.product.price - b.product.price;
        if (wantsMostExpensive) return b.product.price - a.product.price;
        if (b.score !== a.score) return b.score - a.score;
        return (b.product.soldCount || 0) - (a.product.soldCount || 0);
      });

    const modifierTokens = new Set([
      'black', 'white', 'maroon', 'pink', 'blush', 'beige', 'rust', 'brown', 'olive', 'green',
      'blue', 'indigo', 'mustard', 'sage', 'grey', 'gray', 'red', 'yellow', 'navy', 'cream',
      'winter', 'summer', 'festive', 'formal', 'casual', 'warm', 'soft', 'modern',
      'classic', 'daily', 'evening', 'everyday', 'elegant', 'cropped', 'oversized', 'printed',
      'embroidered', 'structured', 'tailored', 'flared', 'asymmetrical', 'regular', 'slim',
      'wedding', 'party', 'eid', 'occasion', 'ceremony', 'gift', 'present', 'office', 'work',
      'college', 'university', 'cozy', 'cold', 'date', 'dinner', 'brunch',
    ]);

    const unmatchedCoreNouns = searchTokens.filter((tok) => {
      if (modifierTokens.has(tok)) return false;
      const singular = tok.endsWith('s') && tok.length > 3 ? tok.slice(0, -1) : tok;
      const escaped = singular.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(`\\b${escaped}(?:s|es)?\\b`, 'i');
      return !pool.some((p) => {
        const hay = [
          p.name,
          p.sku,
          p.slug,
          p.category?.name || '',
          p.material || '',
          p.shortDescription || '',
          p.description || '',
          ...(p.tags || []),
        ].join(' ');
        return re.test(hay);
      });
    });

    if (matchedEntries.length === 0 || (searchTokens.length >= 2 && unmatchedCoreNouns.length > 0)) {
      specificSearchMissed = true;
      results = [];
    } else {
      const fullMatches = matchedEntries.filter(
        (s) => s.matchedTokenCount === searchTokens.length || s.score >= 100
      );
      if (
        !wantsCheapest &&
        !wantsMostExpensive &&
        fullMatches.length === 1 &&
        (searchTokens.length >= 2 || fullMatches[0].score >= 100)
      ) {
        results = [fullMatches[0].product];
      } else if (fullMatches.length > 0) {
        results = fullMatches.slice(0, 4).map((s) => s.product);
      } else {
        results = matchedEntries.slice(0, 4).map((s) => s.product);
      }
    }
  } else {
    const sorted = [...pool].sort((a, b) => {
      if (wantsCheapest) return a.price - b.price;
      if (wantsMostExpensive) return b.price - a.price;
      if (wantsNewest) {
        return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      }
      if (wantsTrending) {
        return (Number(Boolean(b.isTrending)) - Number(Boolean(a.isTrending))) || (b.soldCount || 0) - (a.soldCount || 0);
      }
      return (Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured))) || (b.soldCount || 0) - (a.soldCount || 0);
    });
    results = sorted.slice(0, 4);
    if (results.length === 0 && (budget.max !== undefined || budget.min !== undefined || saleRequested || matchedCat)) {
      specificSearchMissed = true;
    }
  }

  return {
    matches: results,
    specificSearchMissed,
    budget,
    saleRequested,
    wantsCheapest,
    wantsMostExpensive,
  };
}

async function createReturnWorkflow(params: {
  orderNumber: string;
  reason: string;
  returnWindowDays: number;
  storeName: string;
  userId?: string;
  email?: string;
}): Promise<{
  eligible: boolean;
  reasonMessage: string;
  returnData?: AIReturnSummary;
}> {
  const order = await Order.findOne({ orderNumber: new RegExp(`^${params.orderNumber}$`, 'i') });
  if (!order) {
    return {
      eligible: false,
      reasonMessage: `I couldn't find an order matching **${params.orderNumber}**. Please verify your order number and try again.`,
    };
  }

  if (order.status === 'cancelled' || order.status === 'refunded') {
    return {
      eligible: false,
      reasonMessage: `Order **${order.orderNumber}** is already **${order.status.toUpperCase()}** and cannot be returned.`,
    };
  }

  if (order.status === 'return_requested') {
    const existingRet = await Return.findOne({ order: order._id }).lean();
    if (existingRet) {
      const retStatusLabel =
        existingRet.status === 'refunded'
          ? 'Refunded'
          : existingRet.status === 'rejected'
            ? 'Reject'
            : existingRet.status === 'approved'
              ? 'Approved'
              : existingRet.status === 'pending'
                ? 'Pending Admin Approval'
                : existingRet.status.toUpperCase();
      return {
        eligible: true,
        reasonMessage: `A return & refund request (**${existingRet.returnNumber}**) is already active for order **${order.orderNumber}**.\n\n**Status:** ${retStatusLabel} · **Refund Amount:** $${existingRet.refundAmount.toLocaleString()} · **Payment:** \`${order.paymentStatus}\``,
        returnData: {
          returnNumber: existingRet.returnNumber,
          orderNumber: order.orderNumber,
          status: existingRet.status,
          refundAmount: existingRet.refundAmount,
          refundStatus: existingRet.refundStatus,
        },
      };
    }
  }

  if (order.status !== 'delivered') {
    return {
      eligible: false,
      reasonMessage: `Order **${order.orderNumber}** is currently **${order.status.toUpperCase()}**. Returns can only be initiated once delivered. ${['pending', 'confirmed'].includes(order.status)
        ? `Since it has not shipped yet, reply **"Cancel order ${order.orderNumber}"** right here in chat and I will submit your cancellation & refund request for Admin approval.`
        : `Once delivered, you have ${params.returnWindowDays} days to request a return.`
        }`,
    };
  }

  const deliveredDate = order.deliveredAt || order.updatedAt;
  const daysSinceDelivery = differenceInDays(new Date(), new Date(deliveredDate));
  if (daysSinceDelivery > params.returnWindowDays) {
    return {
      eligible: false,
      reasonMessage: `Order **${order.orderNumber}** was delivered **${daysSinceDelivery} days ago**, which is past our **${params.returnWindowDays}-day** return window. Let me know if you'd like to talk to a support specialist for special review.`,
    };
  }

  const returnNumber = `RET-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;
  const returnStatus = 'pending' as const;
  const refundStatus = 'pending' as const;

  order.status = 'return_requested';
  order.refundAmount = order.total;
  order.statusHistory.push({
    status: 'return_requested',
    timestamp: new Date(),
    note: `Return & refund request ${returnNumber} submitted via AI Support (pending admin approval)`,
  });
  await order.save();

  const createdReturn = await Return.create({
    returnNumber,
    order: order._id,
    orderNumber: order.orderNumber,
    user: order.user || params.userId,
    customerEmail:
      order.guestEmail || order.shippingAddress.email || params.email || 'guest@shopassistai.com',
    customerName: order.shippingAddress.name,
    items: order.items.map((item) => ({
      product: item.product,
      name: item.name,
      quantity: item.quantity,
      price: item.price,
      reason: params.reason || 'customer_request',
      condition: 'unopened',
    })),
    reason: params.reason || 'Requested via Store Assistant',
    description: `AI-submitted return & refund request for delivered order (${daysSinceDelivery} days since delivery) — awaiting admin approval.`,
    status: returnStatus,
    refundAmount: order.total,
    refundStatus,
    refundMethod: order.paymentMethod || 'stripe',
    initiatedByAI: true,
    statusHistory: [
      {
        status: 'pending',
        timestamp: new Date(),
        note: 'Return & refund request created by AI Support (awaiting admin approval)',
      },
    ],
  });

  await Ticket.create({
    ticketNumber: `TKT-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`,
    user: order.user || params.userId,
    guestEmail: order.guestEmail || order.shippingAddress.email || 'guest@shopassistai.com',
    guestName: order.shippingAddress.name,
    subject: `Return & Refund Request (Pending Admin Approval) — ${returnNumber} (${order.orderNumber})`,
    category: 'return',
    status: 'open',
    priority: 'medium',
    relatedOrder: order._id,
    relatedReturn: createdReturn._id,
    messages: [
      {
        sender: 'ai',
        content: `Return & refund request ${returnNumber} for $${order.total.toLocaleString()} submitted via AI Support. Pending Admin approval before refund is processed.`,
        timestamp: new Date(),
      },
    ],
  });

  const targetEmail = order.guestEmail || order.shippingAddress.email;
  if (targetEmail) {
    await sendReturnEmail({
      email: targetEmail,
      customerName: order.shippingAddress.name,
      orderNumber: order.orderNumber,
      returnNumber,
      refundAmount: order.total,
      status: returnStatus,
    });
  }

  return {
    eligible: true,
    reasonMessage: `I've verified that order **${order.orderNumber}** was delivered ${daysSinceDelivery} days ago (within ${params.storeName}'s ${params.returnWindowDays}-day return policy) and submitted your request for **Admin approval**.\n\n**Return Request:** ${returnNumber} (**Pending Admin Approval**)\n**Refund Amount:** $${order.total.toLocaleString()} (Will be processed once approved by Admin)\n**Order Status:** \`${order.status}\` · **Payment:** \`${order.paymentStatus}\``,
    returnData: {
      returnNumber,
      orderNumber: order.orderNumber,
      status: returnStatus,
      refundAmount: order.total,
      refundStatus,
    },
  };
}

/** Strict, sandboxed recursive-descent math parser (supports +, -, *, /, ^, parentheses, %, sqrt). */
function evaluateMathExpression(raw: string): number | null {
  let expr = raw
    .replace(/,/g, '')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/\bplus\b/gi, '+')
    .replace(/\bminus\b/gi, '-')
    .replace(/\btimes\b|\bmultiplied by\b/gi, '*')
    .replace(/\bdivided by\b/gi, '/')
    .trim();

  // Percentage phrasing: "20% of 5000" or "15% off 8000"
  const pctOfMatch = expr.match(/(-?\d+(?:\.\d+)?)\s*%\s*of\s*(-?\d+(?:\.\d+)?)/i);
  if (pctOfMatch) {
    const pct = Number(pctOfMatch[1]);
    const base = Number(pctOfMatch[2]);
    return Number(((pct / 100) * base).toFixed(4));
  }
  const pctOffMatch = expr.match(/(-?\d+(?:\.\d+)?)\s*%\s*(?:off|discount on)\s*(-?\d+(?:\.\d+)?)/i);
  if (pctOffMatch) {
    const pct = Number(pctOffMatch[1]);
    const base = Number(pctOffMatch[2]);
    return Number((base * (1 - pct / 100)).toFixed(4));
  }

  // Square root phrasing
  const sqrtMatch = expr.match(/(?:sqrt|square root of)\s*\(?\s*(\d+(?:\.\d+)?)\s*\)?/i);
  if (sqrtMatch) {
    const n = Number(sqrtMatch[1]);
    return n >= 0 ? Number(Math.sqrt(n).toFixed(4)) : null;
  }

  // Extract pure arithmetic expression substring if embedded in a sentence
  const arithSub = expr.match(/[-+(]?\s*\d+(?:\.\d+)?(?:\s*[+\-*/^]\s*\(?\s*-?\d+(?:\.\d+)?\s*\)?)+/);
  if (!arithSub) return null;
  expr = arithSub[0].replace(/\s+/g, '');

  if (!/^[0-9+\-*/^().]+$/.test(expr)) return null;

  let idx = 0;
  const parseExpr = (): number | null => {
    let left = parseTerm();
    if (left === null) return null;
    while (idx < expr.length && (expr[idx] === '+' || expr[idx] === '-')) {
      const op = expr[idx++];
      const right = parseTerm();
      if (right === null) return null;
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };
  const parseTerm = (): number | null => {
    let left = parsePower();
    if (left === null) return null;
    while (idx < expr.length && (expr[idx] === '*' || expr[idx] === '/')) {
      const op = expr[idx++];
      const right = parsePower();
      if (right === null) return null;
      if (op === '/' && right === 0) return null;
      left = op === '*' ? left * right : left / right;
    }
    return left;
  };
  const parsePower = (): number | null => {
    const left = parseUnary();
    if (left === null) return null;
    if (idx < expr.length && expr[idx] === '^') {
      idx++;
      const right = parsePower();
      if (right === null) return null;
      return Math.pow(left, right);
    }
    return left;
  };
  const parseUnary = (): number | null => {
    if (expr[idx] === '-') {
      idx++;
      const v = parseUnary();
      return v === null ? null : -v;
    }
    if (expr[idx] === '+') {
      idx++;
      return parseUnary();
    }
    return parsePrimary();
  };
  const parsePrimary = (): number | null => {
    if (expr[idx] === '(') {
      idx++;
      const v = parseExpr();
      if (expr[idx] !== ')') return null;
      idx++;
      return v;
    }
    const start = idx;
    while (idx < expr.length && /[0-9.]/.test(expr[idx])) idx++;
    if (idx === start) return null;
    const n = Number(expr.slice(start, idx));
    return Number.isFinite(n) ? n : null;
  };

  const result = parseExpr();
  if (result === null || idx !== expr.length || !Number.isFinite(result)) return null;
  return Number(result.toFixed(6));
}

function tryUnitConversion(text: string): string | null {
  const m = text.match(/(-?\d+(?:\.\d+)?)\s*(°?\s*[cf]\b|celsius|fahrenheit|km|kilometers?|miles?|mi\b|kg|kilograms?|lbs?|pounds?|cm|centimeters?|inches?|in\b|meters?|feet|ft\b|hours?|hrs?|minutes?|mins?)\s+(?:to|in|into)\s+(°?\s*[cf]\b|celsius|fahrenheit|km|kilometers?|miles?|mi\b|kg|kilograms?|lbs?|pounds?|cm|centimeters?|inches?|in\b|meters?|feet|ft\b|hours?|hrs?|minutes?|mins?)/i);
  if (!m) return null;
  const val = Number(m[1]);
  const from = m[2].replace(/[°\s]/g, '').toLowerCase();
  const to = m[3].replace(/[°\s]/g, '').toLowerCase();
  if (!Number.isFinite(val)) return null;

  const isC = (u: string) => u === 'c' || u === 'celsius';
  const isF = (u: string) => u === 'f' || u === 'fahrenheit';
  const isKm = (u: string) => u === 'km' || u.startsWith('kilometer');
  const isMi = (u: string) => u === 'mi' || u.startsWith('mile');
  const isKg = (u: string) => u === 'kg' || u.startsWith('kilogram');
  const isLb = (u: string) => u.startsWith('lb') || u.startsWith('pound');
  const isCm = (u: string) => u === 'cm' || u.startsWith('centimeter');
  const isIn = (u: string) => u === 'in' || u.startsWith('inch');
  const isM = (u: string) => u === 'm' || u.startsWith('meter');
  const isFt = (u: string) => u === 'ft' || u === 'feet';
  const isHr = (u: string) => u.startsWith('hour') || u.startsWith('hr');
  const isMin = (u: string) => u.startsWith('min');

  if (isC(from) && isF(to)) return `${val}°C equals **${Number(((val * 9) / 5 + 32).toFixed(2))}°F**.`;
  if (isF(from) && isC(to)) return `${val}°F equals **${Number((((val - 32) * 5) / 9).toFixed(2))}°C**.`;
  if (isKm(from) && isMi(to)) return `${val} km equals **${Number((val * 0.621371).toFixed(3))} miles**.`;
  if (isMi(from) && isKm(to)) return `${val} miles equals **${Number((val * 1.60934).toFixed(3))} km**.`;
  if (isKg(from) && isLb(to)) return `${val} kg equals **${Number((val * 2.20462).toFixed(3))} lbs**.`;
  if (isLb(from) && isKg(to)) return `${val} lbs equals **${Number((val / 2.20462).toFixed(3))} kg**.`;
  if (isCm(from) && isIn(to)) return `${val} cm equals **${Number((val / 2.54).toFixed(3))} inches**.`;
  if (isIn(from) && isCm(to)) return `${val} inches equals **${Number((val * 2.54).toFixed(2))} cm**.`;
  if (isM(from) && isCm(to)) return `${val} meters equals **${Number((val * 100).toFixed(2))} cm**.`;
  if (isCm(from) && isM(to)) return `${val} cm equals **${Number((val / 100).toFixed(4))} meters**.`;
  if (isFt(from) && isCm(to)) return `${val} ft equals **${Number((val * 30.48).toFixed(2))} cm**.`;
  if (isHr(from) && isMin(to)) return `${val} hours equals **${Number((val * 60).toFixed(2))} minutes**.`;
  if (isMin(from) && isHr(to)) return `${val} minutes equals **${Number((val / 60).toFixed(3))} hours**.`;
  return null;
}

function answerDeterministicGeneralQuestion(
  msg: string,
  storeName: string
): { reply: string; isFactualOrGreeting: boolean } {
  const q = msg.toLowerCase().trim();

  // 1. Unit Conversion
  const conversion = tryUnitConversion(msg);
  if (conversion) {
    return { reply: conversion, isFactualOrGreeting: true };
  }

  // 2. Number comparisons ("which is bigger 9.11 or 9.9")
  const cmpMatch = msg.match(/(?:which|what)\s+is\s+(bigger|larger|greater|smaller)\s*[,:]?\s*(-?\d+(?:\.\d+)?)\s+(?:or|and|vs\.?)\s+(-?\d+(?:\.\d+)?)/i);
  if (cmpMatch) {
    const wantSmaller = cmpMatch[1].toLowerCase() === 'smaller';
    const n1 = Number(cmpMatch[2]);
    const n2 = Number(cmpMatch[3]);
    if (n1 === n2) {
      return { reply: `Mathematically, **${cmpMatch[2]}** and **${cmpMatch[3]}** are **equal**.`, isFactualOrGreeting: true };
    }
    const answer = wantSmaller ? (n1 < n2 ? cmpMatch[2] : cmpMatch[3]) : (n1 > n2 ? cmpMatch[2] : cmpMatch[3]);
    return {
      reply: `Mathematically, **${answer}** is ${cmpMatch[1].toLowerCase()} (**${Math.max(n1, n2)} > ${Math.min(n1, n2)}**).`,
      isFactualOrGreeting: true,
    };
  }

  // 3. Exact Arithmetic & Percentages
  const mathVal = evaluateMathExpression(msg);
  if (mathVal !== null) {
    return {
      reply: `The answer is **${mathVal.toLocaleString(undefined, { maximumFractionDigits: 6 })}**.`,
      isFactualOrGreeting: true,
    };
  }

  // 4. Date / Day / Year
  if (/\b(what day is today|today'?s date|current date|what date is it|what year is it)\b/i.test(q)) {
    const now = new Date();
    return {
      reply: `Today is **${now.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })}**.`,
      isFactualOrGreeting: true,
    };
  }

  if (/\bwho (are you|made you|built you|created you)\b/i.test(q) || /\bwhat can you do\b/i.test(q)) {
    return {
      reply: `I’m **${storeName}**, your AI shopping and customer support assistant! I can help you check product availability and recommendations, track orders (\`SA-...\`), update pre-dispatch delivery addresses, start eligible return & refund requests, answer shipping and return policy questions, or connect you with our support team.`,
      isFactualOrGreeting: true,
    };
  }
  if (/^(hi|hello|hey|salam|assalam|assalam[- ]o[- ]alaikum|good morning|good afternoon|good evening)\b[!.,\s]*$/i.test(q) || /\bhow are you\b/i.test(q)) {
    return {
      reply: `Hello! Ready to help on **${storeName}**. Ask me about any outfit, fragrance, order number, shipping/return policy, or product recommendation!`,
      isFactualOrGreeting: true,
    };
  }
  if (/^(thanks|thank you|thx|jazakallah|shukriya)\b/i.test(q)) {
    return {
      reply: `You're very welcome! Let me know anytime if you need help finding an item, checking an order, or anything else on **${storeName}**.`,
      isFactualOrGreeting: true,
    };
  }

  return {
    reply: `I'd be happy to help you! At **${storeName}**, you can ask me about our **Ready to Wear**, **Unstitched**, **WEST**, and **Fragrances** collections, product prices and availability, order tracking, delivery address updates, returns & refunds, or shipping policies. What are you looking for today?`,
    isFactualOrGreeting: false,
  };
}

const LIVE_CTX_TTL_MS = 30_000;
let cachedLiveCtx: Awaited<ReturnType<typeof loadLiveStoreContextText>> | null = null;
let cachedLiveCtxAt = 0;

const getCachedStoreContext = unstable_cache(
  async () => loadLiveStoreContextText(),
  ['ai-live-store-context'],
  { revalidate: 60, tags: ['storefront'] }
);

async function buildLiveStoreContextText() {
  const now = Date.now();
  if (cachedLiveCtx && now - cachedLiveCtxAt < LIVE_CTX_TTL_MS) {
    return cachedLiveCtx;
  }
  const fresh = await getCachedStoreContext();
  cachedLiveCtx = fresh;
  cachedLiveCtxAt = now;
  return fresh;
}

async function loadLiveStoreContextText() {
  await connectDB();
  const [settings, categories, products, storeContent] = await Promise.all([
    StoreSettings.findOne({ key: 'global' }).lean(),
    Category.find({ isActive: true }).sort({ sortOrder: 1 }).lean(),
    Product.find({ isActive: true })
      .populate('category', 'name slug')
      .select(
        'name slug sku price comparePrice images sizes colors material careInstructions description shortDescription tags stock isFeatured isTrending badge soldCount createdAt category'
      )
      .sort({ soldCount: -1 })
      .lean(),
    StoreContent.findOne({ key: 'global' })
      .select('policies trendGrid newInCards sizeChart chatbotQuickActions')
      .lean(),
  ]);

  const storeName = settings?.storeName || 'ShopAssist AI';
  const catalogLines = products
    .filter((p) => p.stock > 0)
    .map((p) => {
      const cat = (p.category as unknown as { name?: string })?.name || '';
      return `- ${p.name} | slug:${p.slug} | ${cat} | $${p.price}${p.comparePrice ? ` (was $${p.comparePrice})` : ''} | ${(p.colors || []).slice(0, 3).join('/')} | ${p.material || 'Standard'}`;
    });

  const policyLines = (storeContent?.policies || []).map(
    (pol) => `- [id:${pol.id} | ${pol.section}] ${pol.summary}`
  );

  const sizeChartLines = (storeContent?.sizeChart || []).map(
    (row) => `- Size ${row.size}: Chest ${row.chest}", Length ${row.length}", Shoulder ${row.shoulder}"`
  );

  const dynamicFollowUps = [
    ...(storeContent?.chatbotQuickActions || []).map((a) => a.prompt),
    ...categories.slice(0, 2).map((c) => `Show ${c.name}`),
  ].filter(Boolean);

  const payload = {
    settings,
    categories,
    products: products as unknown as LiveProductRecord[],
    storeContent,
    storeName,
    dynamicFollowUps: Array.from(new Set(dynamicFollowUps)).slice(0, 3),
    promptContext: `Store Name: ${storeName}
Support Email: ${settings?.supportEmail || 'wecare@shopassistai.com'}
Support Phone: ${settings?.supportPhone || '+1 (212) 555-0194'}
HQ Address: ${settings?.address || 'New York, NY, USA'}
Free Shipping Threshold: $${settings?.freeShippingThreshold ?? 75} (Standard $${settings?.standardShippingCost ?? 5}, Express $${settings?.expressShippingCost ?? 15})
Active Promo Code: WELCOME10 (10% discount on cart/checkout)
Return Window: ${settings?.returnWindowDays ?? 30} days (Fragrances and intimate apparel non-returnable unless damaged/defective)
Active Categories: ${categories.map((c) => `${c.name} (/category/${c.slug})`).join(', ')}

LIVE STORE PRODUCT CATALOG:
${catalogLines.join('\n')}

STORE SIZE CHART (INCHES):
${sizeChartLines.join('\n') || 'Standard XS–XL sizing'}

STORE POLICIES & FAQS:
${policyLines.join('\n')}`,
  };
  return JSON.parse(JSON.stringify(payload)) as typeof payload;
}

function formatProductDetailsAnswer(p: LiveProductRecord): string {
  const discountInfo =
    p.comparePrice && p.comparePrice > p.price
      ? ` *(Special Offer: was $${p.comparePrice.toLocaleString()}, ${Math.round(((p.comparePrice - p.price) / p.comparePrice) * 100)}% off)*`
      : '';
  const stockText = p.stock > 0 ? 'In Stock' : 'Out of Stock';
  return [
    `**${p.name}**${p.category?.name ? ` · ${p.category.name}` : ''}`,
    `• **Price:** $${p.price.toLocaleString()}${discountInfo}`,
    `• **Availability:** ${stockText}`,
    p.sizes?.length ? `• **Sizes:** ${p.sizes.join(', ')}` : '',
    p.colors?.length ? `• **Colors:** ${p.colors.join(', ')}` : '',
    p.material ? `• **Material / Notes:** ${p.material}` : '',
    p.careInstructions ? `• **Care:** ${p.careInstructions}` : '',
    p.description ? `\n${p.description}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export type ChatHistoryItem = {
  role: 'user' | 'assistant';
  content: string;
  intent?: string;
  actionsTaken?: string[];
};

function extractAddressChangeInput(
  message: string,
  awaitingNewAddress: boolean
): { street: string; city?: string } | null {
  const cleaned = message.trim();
  const explicitMatch =
    cleaned.match(/\b(?:change|update|modify|edit|set)\b.*?\baddress\b.*?\b(?:to|:)\s+(.+)$/i) ||
    cleaned.match(/\bdeliver(?:y)?\s+to\s+(.+)$/i) ||
    cleaned.match(/\bnew\s+address\s*(?:is|:)?\s+(.+)$/i);

  let rawAddress = explicitMatch?.[1] || '';

  if (!rawAddress && awaitingNewAddress) {
    const looksLikeCommand =
      /^(what|how|where|when|why|can i|could i|do you|show|recommend|track|return|refund|cancel|escalate|talk|speak|hello|hi|hey)\b/i.test(
        cleaned
      );
    const hasAddressMarkers =
      cleaned.length >= 6 &&
      (/,/.test(cleaned) ||
        /\b(house|street|st|road|rd|block|phase|sector|flat|apt|floor|avenue|lane|plot|dha|gulberg|clifton|johar|bahria|model town|f-\d|g-\d|e-\d)\b/i.test(
          cleaned
        ) ||
        /\d/.test(cleaned));
    if (!looksLikeCommand && hasAddressMarkers) {
      rawAddress = cleaned;
    }
  }

  rawAddress = rawAddress
    .replace(/^['"]|['"]$/g, '')
    .replace(/,?\s*please[.!?]*$/i, '')
    .replace(/[.!?]+$/, '')
    .trim();

  if (rawAddress.length < 4) return null;

  const parts = rawAddress
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (parts.length >= 2) {
    const lastPart = parts[parts.length - 1];
    const knownCity =
      /^(new york|los angeles|chicago|houston|phoenix|philadelphia|san antonio|san diego|dallas|san jose|austin|seattle|miami|boston|atlanta|denver|san francisco)$/i.test(
        lastPart
      );
    const looksLikeCity =
      knownCity ||
      (parts.length >= 3 &&
        !/\d|\b(block|phase|sector|street|st|road|rd|house|plot|flat|apt|floor|lane)\b/i.test(lastPart) &&
        lastPart.length >= 3 &&
        lastPart.length <= 28);
    if (looksLikeCity) {
      return {
        street: parts.slice(0, -1).join(', '),
        city: lastPart,
      };
    }
  }

  return { street: rawAddress };
}

function generateDirectOrderNumber(): string {
  const year = new Date().getFullYear();
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `SA-${year}-${suffix}`;
}

function findOrderProduct(
  text: string,
  products: LiveProductRecord[],
  activePageProduct: LiveProductRecord | null,
  history?: ChatHistoryItem[]
): { product: LiveProductRecord | null; requestedTerm: boolean } {
  const lower = text.toLowerCase();
  const cleanTokens = lower
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOPWORDS.has(w) && !['order', 'buy', 'purchase', 'place', 'book', 'qty', 'quantity', 'size', 'color', 'name', 'phone', 'email', 'address', 'cod', 'cash', 'delivery', 'confirm', 'please', 'want', 'need', 'would', 'like'].includes(w));

  let best: LiveProductRecord | null = null;
  let bestScore = 0;

  for (const p of products) {
    const pNameLower = p.name.toLowerCase();
    const pSlugLower = p.slug.toLowerCase();
    if (lower.includes(pNameLower) || lower.includes(pSlugLower)) {
      return { product: p, requestedTerm: true };
    }
    const nameWords = pNameLower
      .replace(/[^a-z0-9\s-]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !['piece', 'with', 'and', 'the', 'for'].includes(w));
    let score = 0;
    for (const w of nameWords) {
      if (cleanTokens.includes(w)) score += w.length;
    }
    if (score > bestScore && score >= 4) {
      bestScore = score;
      best = p;
    }
  }

  if (best) return { product: best, requestedTerm: true };

  if (/\b(this|it|that|first one|second one|this product|this item)\b/i.test(lower)) {
    const refProd = activePageProduct || resolveReferencedProductFromHistory(products, history);
    if (refProd) return { product: refProd, requestedTerm: true };
  }

  if (activePageProduct && /\b(order|buy|purchase)\s*(now|please)?$/i.test(lower.trim())) {
    return { product: activePageProduct, requestedTerm: true };
  }

  return { product: null, requestedTerm: cleanTokens.length > 0 };
}

function extractOrderQuantity(text: string, allowBareNumber: boolean): number | undefined {
  const explicitMatch =
    text.match(/\b(?:qty|quantity|pieces?|pcs)\s*[:=\-]?\s*(\d{1,2})\b/i) ||
    text.match(/\b(\d{1,2})\s*(?:pieces?|pcs|units?|x)\b/i) ||
    text.match(/\b(?:order|buy|purchase|get)\s+(\d{1,2})\b/i);
  if (explicitMatch?.[1]) {
    const n = Number.parseInt(explicitMatch[1], 10);
    if (n >= 1 && n <= 20) return n;
  }
  if (allowBareNumber) {
    const bare = text.trim().match(/^(\d{1,2})$/);
    if (bare?.[1]) {
      const n = Number.parseInt(bare[1], 10);
      if (n >= 1 && n <= 20) return n;
    }
  }
  return undefined;
}

function extractOrderSizeAndColor(
  text: string,
  product: LiveProductRecord
): { size?: string; color?: string } {
  const lower = text.toLowerCase();
  const sizeAliases: Record<string, string[]> = {
    xs: ['xs', 'extra small'],
    s: ['s', 'small'],
    m: ['m', 'medium'],
    l: ['l', 'large'],
    xl: ['xl', 'extra large'],
    xxl: ['xxl', '2xl'],
  };

  let size: string | undefined;
  for (const s of product.sizes || []) {
    const sl = s.toLowerCase();
    const aliases = sizeAliases[sl] || [sl];
    if (
      aliases.some((alias) =>
        new RegExp(`(?:^|[^a-z0-9])${alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=$|[^a-z0-9])`, 'i').test(lower)
      )
    ) {
      size = s;
      break;
    }
  }

  let color: string | undefined;
  for (const c of product.colors || []) {
    if (lower.includes(c.toLowerCase())) {
      color = c;
      break;
    }
  }

  return { size, color };
}

function parseAddressParts(rawAddress: string): {
  street?: string;
  city?: string;
  province?: string;
  postalCode?: string;
} {
  const parts = rawAddress
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length === 0) return {};
  if (parts.length === 1) return { street: parts[0] };
  if (parts.length === 2) return { street: parts[0], city: parts[1] };

  const last = parts[parts.length - 1];
  const zipMatch = last.match(/^(.+?)\s+(\d{4,6})$/);
  if (zipMatch) {
    return {
      street: parts.slice(0, -2).join(', ') || parts[0],
      city: parts[parts.length - 2],
      province: zipMatch[1].trim(),
      postalCode: zipMatch[2].trim(),
    };
  }
  return {
    street: parts.slice(0, -2).join(', ') || parts[0],
    city: parts[parts.length - 2],
    province: last,
  };
}

function extractOrderContactAndAddress(
  text: string,
  draft: IPendingOrderDraft,
  isCollectingDetails: boolean
): Partial<IPendingOrderDraft> {
  const out: Partial<IPendingOrderDraft> = {};
  const email = extractEmailAddress(text);
  if (email) out.email = email;

  if (/\bWELCOME10\b/i.test(text)) {
    out.couponCode = 'WELCOME10';
  }

  const labeledName = text.match(/\b(?:name|full name)\s*[:=\-]\s*([^\n,;]+)/i);
  if (labeledName?.[1]?.trim()) out.name = labeledName[1].trim();

  const labeledPhone = text.match(/\b(?:phone|mobile|cell|contact|tel)\s*[:=\-]\s*(\+?\d[\d\s\-()]{6,16}\d)/i);
  const genericPhone = text.match(/(?:^|[\s,;:])(\+?\d[\d\s\-()]{7,16}\d)(?=$|[\s,;])/);
  if (labeledPhone?.[1]) {
    out.phone = labeledPhone[1].trim();
  } else if (genericPhone?.[1]) {
    out.phone = genericPhone[1].trim();
  }

  const labeledPostal = text.match(/\b(?:postal(?:\s*code)?|zip(?:\s*code)?)\s*[:=\-]\s*([a-z0-9\- ]{3,12})/i);
  if (labeledPostal?.[1]?.trim()) out.postalCode = labeledPostal[1].trim();

  const labeledProvince = text.match(/\b(?:province|state)\s*[:=\-]\s*([^\n,;]+)/i);
  if (labeledProvince?.[1]?.trim()) out.province = labeledProvince[1].trim();

  const labeledCity = text.match(/\bcity\s*[:=\-]\s*([^\n,;]+)/i);
  if (labeledCity?.[1]?.trim()) out.city = labeledCity[1].trim();

  const labeledStreet = text.match(/\b(?:address|street|deliver to|ship to)\s*[:=\-]?\s*([^\n]+)/i);
  if (labeledStreet?.[1]?.trim()) {
    const parsed = parseAddressParts(labeledStreet[1].trim());
    if (parsed.street) out.street = parsed.street;
    if (parsed.city && !out.city) out.city = parsed.city;
    if (parsed.province && !out.province) out.province = parsed.province;
    if (parsed.postalCode && !out.postalCode) out.postalCode = parsed.postalCode;
  }

  if (isCollectingDetails && (!out.name || !out.street || !out.city)) {
    const residual = text
      .replace(email || '', '')
      .replace(out.phone || '', '')
      .replace(/\b(?:name|full name|phone|mobile|email|address|street|city|province|state|postal(?:\s*code)?|zip(?:\s*code)?)\s*[:=\-]/gi, ',')
      .trim();

    const segments = residual
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2);

    if (segments.length >= 2) {
      if (!draft.name && !out.name && !/\d|\b(street|st|road|rd|block|phase|sector|house|flat|apt)\b/i.test(segments[0]) && segments[0].split(/\s+/).length <= 4) {
        out.name = segments.shift()!;
      }
      if (segments.length > 0 && (!draft.street || !out.street)) {
        const parsed = parseAddressParts(segments.join(', '));
        if (parsed.street && !out.street) out.street = parsed.street;
        if (parsed.city && !out.city) out.city = parsed.city;
        if (parsed.province && !out.province) out.province = parsed.province;
        if (parsed.postalCode && !out.postalCode) out.postalCode = parsed.postalCode;
      }
    } else if (segments.length === 1) {
      const only = segments[0];
      if (!draft.name && !out.name && !/\d|\b(street|st|road|rd|block|phase|sector)\b/i.test(only) && only.split(/\s+/).length <= 4) {
        out.name = only;
      } else if (!draft.street || !out.street) {
        const parsed = parseAddressParts(only);
        if (parsed.street) out.street = parsed.street;
        if (parsed.city && !out.city) out.city = parsed.city;
      }
    }
  }

  return out;
}

function computeOrderTotals(
  price: number,
  quantity: number,
  couponCode: string | undefined,
  settings: { freeShippingThreshold?: number; standardShippingCost?: number } | null | undefined
) {
  const subtotal = price * quantity;
  const threshold = settings?.freeShippingThreshold ?? 75;
  const stdShipping = settings?.standardShippingCost ?? 5;
  const shippingCost = subtotal >= threshold ? 0 : stdShipping;
  const discount = couponCode?.toUpperCase() === 'WELCOME10' ? Math.round(subtotal * 0.1) : 0;
  const total = Math.max(0, subtotal + shippingCost - discount);
  return { subtotal, shippingCost, discount, total };
}

function buildOrderConfirmationReply(
  draft: IPendingOrderDraft,
  settings: { freeShippingThreshold?: number; standardShippingCost?: number } | null | undefined
): string {
  const qty = draft.quantity || 1;
  const price = draft.price || 0;
  const { subtotal, shippingCost, discount, total } = computeOrderTotals(
    price,
    qty,
    draft.couponCode,
    settings
  );
  const variantParts = [draft.size, draft.color].filter(Boolean).join(' · ');
  const addressLine = [draft.street, draft.city, draft.province !== draft.city ? draft.province : '', draft.postalCode]
    .filter(Boolean)
    .join(', ');

  return (
    `Please review and confirm your order details:\n\n` +
    `• **Item:** ${draft.productName}${variantParts ? ` (${variantParts})` : ''} × ${qty} — $${subtotal.toLocaleString()}\n` +
    `• **Shipping:** ${shippingCost === 0 ? 'FREE' : `$${shippingCost.toLocaleString()}`}\n` +
    (discount > 0 ? `• **Discount (${draft.couponCode}):** -$${discount.toLocaleString()}\n` : '') +
    `• **Total:** **$${total.toLocaleString()}**\n` +
    `• **Payment Method:** Cash on Delivery (COD)\n` +
    `• **Customer:** ${draft.name} · ${draft.phone}${draft.email ? ` · ${draft.email}` : ''}\n` +
    `• **Delivery Address:** ${addressLine}\n\n` +
    `Reply **Confirm** (or **Yes**) to place this order now, or let me know if you'd like to change anything.`
  );
}

async function placeDirectChatOrder(
  draft: IPendingOrderDraft,
  params: { userId?: string; userEmail?: string },
  settings: { freeShippingThreshold?: number; standardShippingCost?: number } | null | undefined
): Promise<{ ok: true; orderSummary: AIOrderSummary } | { ok: false; error: string }> {
  const qty = Math.max(1, draft.quantity || 1);
  const updatedProduct = await Product.findOneAndUpdate(
    { _id: draft.productId, stock: { $gte: qty } },
    { $inc: { stock: -qty, soldCount: qty } },
    { new: true }
  );

  if (!updatedProduct) {
    return {
      ok: false,
      error: `I'm sorry — **${draft.productName}** no longer has enough stock for quantity **${qty}**. Please choose a lower quantity or another in-stock item.`,
    };
  }

  const { subtotal, shippingCost, discount, total } = computeOrderTotals(
    updatedProduct.price,
    qty,
    draft.couponCode,
    settings
  );

  let orderNumber = generateDirectOrderNumber();
  while (await Order.exists({ orderNumber })) {
    orderNumber = generateDirectOrderNumber();
  }

  const estimatedDelivery = addDays(new Date(), 5);
  const trackingNumber = `UPS-US-${Math.floor(1000000 + Math.random() * 9000000)}`;
  const customerEmail = (draft.email || params.userEmail || '').trim();
  const province = (draft.province || draft.city || 'Standard').trim();

  const orderItems = [
    {
      product: updatedProduct._id,
      name: updatedProduct.name,
      image: updatedProduct.images[0] || '',
      price: updatedProduct.price,
      quantity: qty,
      size: draft.size || updatedProduct.sizes?.[0] || 'Standard',
      color: draft.color || updatedProduct.colors?.[0] || '',
      sku: updatedProduct.sku,
    },
  ];

  const createdOrder = await Order.create({
    orderNumber,
    user: params.userId || undefined,
    guestEmail: customerEmail || undefined,
    guestName: draft.name,
    items: orderItems,
    shippingAddress: {
      name: draft.name!,
      email: customerEmail || undefined,
      phone: draft.phone!,
      street: draft.street!,
      city: draft.city!,
      province,
      postalCode: draft.postalCode || '',
    },
    subtotal,
    shippingCost,
    discount,
    tax: 0,
    total,
    status: 'confirmed',
    paymentStatus: 'pending',
    paymentMethod: 'cod',
    trackingNumber,
    trackingCarrier: 'UPS Express',
    trackingUrl: `/track-order?order=${orderNumber}`,
    notes: 'Placed directly via ShopAssist AI Chat',
    estimatedDelivery,
    statusHistory: [
      {
        status: 'confirmed',
        timestamp: new Date(),
        note: 'Order placed directly via ShopAssist AI Chat (Cash on Delivery)',
      },
    ],
  });

  if (customerEmail) {
    await sendOrderConfirmationEmail({
      orderNumber,
      email: customerEmail,
      customerName: draft.name!,
      total,
      items: orderItems,
      estimatedDelivery,
    });
  }

  const populatedOrder = await Order.findById(createdOrder._id)
    .populate('items.product', 'name slug images')
    .lean();

  return {
    ok: true,
    orderSummary: formatOrderSummary(populatedOrder || createdOrder.toObject()),
  };
}

let openrouterUseFreeFallback = true;

export async function processAIChat(params: {
  message: string;
  sessionId: string;
  userId?: string;
  userEmail?: string;
  userName?: string;
  orderNumberContext?: string;
  currentProductSlug?: string;
  pendingOrder?: IPendingOrderDraft | null;
  verifiedGuestEmail?: string;
  history?: ChatHistoryItem[];
}): Promise<AIProcessResult> {
  const rawMsg = params.message.trim();
  const msg = normalizeUserTypos(rawMsg);
  const lower = msg.toLowerCase();
  const sources: AISource[] = [];
  const actionsTaken: string[] = [];

  const liveCtx = await buildLiveStoreContextText();
  const storeName = liveCtx.storeName;
  const returnWindowDays = liveCtx.settings?.returnWindowDays ?? 30;
  const rawOrderCandidate = extractOrderNumber(msg) || null;
  let detectedOrderNumber = rawOrderCandidate;
  let resolvedOrderExists = false;
  if (rawOrderCandidate) {
    const orderQuery = /^\d{4,6}$/.test(rawOrderCandidate)
      ? { orderNumber: new RegExp(`-${rawOrderCandidate}$`, 'i') }
      : { orderNumber: new RegExp(`^${rawOrderCandidate}$`, 'i') };
    const matchedOrderDoc = await Order.findOne(orderQuery).select('orderNumber').lean();
    if (matchedOrderDoc?.orderNumber) {
      detectedOrderNumber = matchedOrderDoc.orderNumber;
      resolvedOrderExists = true;
    }
  }
  const historyList = params.history || [];
  const lastAssistant = [...historyList].reverse().find((m) => m.role === 'assistant');
  const lastActions = lastAssistant?.actionsTaken || [];

  const isContextualOrderReference =
    /\b(it|its|this order|that order|same order|this one|that one)\b/i.test(lower) ||
    lastActions.some(
      (a) =>
        a === 'awaiting_order_for_tracking' ||
        a === 'awaiting_order_selection' ||
        a === 'awaiting_order_for_cancel' ||
        a === 'awaiting_order_for_return' ||
        a === 'awaiting_order_for_address' ||
        a === 'awaiting_new_address' ||
        a === 'awaiting_order_verification_email' ||
        a.startsWith('awaiting_order_intent:')
    );

  const activeOrderContext =
    detectedOrderNumber || (isContextualOrderReference ? params.orderNumberContext : null) || null;
  const activePageProduct = params.currentProductSlug
    ? liveCtx.products.find((p) => p.slug === params.currentProductSlug) || null
    : null;

  const isBareOrderCode =
    Boolean(detectedOrderNumber) &&
    /^(?:my\s+)?(?:order\s*(?:#|number|num|no\.?|id)?\s*(?:is|was|:|#|-)?\s*|#)?(?:SA-\d{4}-\d{3,6}|\d{4,6})[.?!]*$/i.test(
      lower.trim()
    );

  let sequenceOrderIntent: 'cancel' | 'return' | 'address' | 'track' | 'none' = 'none';
  for (let i = historyList.length - 1; i >= Math.max(0, historyList.length - 6); i--) {
    const h = historyList[i];
    if (h.role === 'assistant') {
      const acts = h.actionsTaken || [];
      if (acts.includes('awaiting_order_for_cancel')) {
        sequenceOrderIntent = 'cancel';
        break;
      }
      if (
        acts.some(
          (a) =>
            a === 'awaiting_order_for_return' ||
            a.includes('returns-1') ||
            a.includes('refund-1') ||
            a.includes('faq-2')
        )
      ) {
        sequenceOrderIntent = 'return';
        break;
      }
      if (acts.includes('awaiting_order_for_address') || acts.includes('awaiting_new_address')) {
        sequenceOrderIntent = 'address';
        break;
      }
      if (acts.includes('awaiting_order_for_tracking') || acts.includes('awaiting_order_selection')) {
        sequenceOrderIntent = 'track';
        break;
      }
      if (acts.some((a) => a.startsWith('cancel_order:') || a.startsWith('request_cancel:'))) {
        break;
      }
    } else if (h.role === 'user') {
      const hl = h.content.toLowerCase();
      if (/\bcancel\b/i.test(hl)) {
        sequenceOrderIntent = 'cancel';
        break;
      }
      if (/\b(return|refund|exchange|send back|money back)\b/i.test(hl)) {
        sequenceOrderIntent = 'return';
        break;
      }
      if (/\b(change|update|modify|edit).*(delivery address|shipping address|my address|order address)\b/i.test(hl)) {
        sequenceOrderIntent = 'address';
        break;
      }
      if (isOrderStatusOrTrackingIntent(hl)) {
        sequenceOrderIntent = 'track';
        break;
      }
    }
  }

  const awaitingTicketEmail =
    lastActions.includes('awaiting_email_for_ticket') && Boolean(extractEmailAddress(rawMsg));

  const awaitingOrderVerificationEmail =
    (lastActions.includes('awaiting_order_verification_email') ||
      lastActions.includes('awaiting_order_for_tracking')) &&
    Boolean(extractEmailAddress(rawMsg));

  // 1. Explicit Escalation / Complicated Case / Human Agent Request
  const wantsHuman =
    awaitingTicketEmail ||
    (/\b(talk to (?:a |an )?(?:human|agent|person|representative|manager|supervisor|someone)|speak (?:to|with) (?:a |an )?(?:human|agent|person|representative|manager|supervisor|someone)|connect me (?:to|with)|escalate(?:\s+this|\s+my|\s+to|\s+sa-)?|open (?:a |support )?ticket|create (?:a |support )?ticket|file (?:a )?complaint|real person|human support|support specialist|charged twice|double charge)\b/i.test(
      lower
    ) ||
      (/\bsupport team\b/i.test(lower) && !/\b(email|phone|number|contact|address|hours)\b/i.test(lower))) ||
    (/\b(my order|my parcel|my package|received|arrived|delivered)\b/i.test(lower) &&
      /\b(damaged|defective|broken|wrong item|wrong size|missing item)\b/i.test(lower) &&
      !/\b(policy|eligible|can i|could i|what if|if it|if my|rules|unless)\b/i.test(lower));

  // 2. Policy vs Action classification for Returns & Tracking
  const isAskingReturnPolicy =
    /\b(return policy|refund policy|exchange policy|returns? & refunds?|shipping (?:and|&) .*returns?|view returns?|how long.*refund|can i return (?:this|the|a|an)? ?(?:product|item|perfume|fragrance|suit|outfit|dress)?|do you accept (?:returns|exchanges)|are (?:perfumes|fragrances|sale items?).*returnable|return window|return eligibility|non[- ]returnable|how (?:do|can) i (?:return|exchange|get a refund))\b/i.test(
      lower
    ) && !/\bstart\b|\binitiate\b|\bprocess\b|\bmy order\b/i.test(lower) && !detectedOrderNumber;

  const awaitingReturnOrder =
    isBareOrderCode && sequenceOrderIntent === 'return' && !/\b(where|track|tracking|shipping|address|cancel)\b/i.test(lower);

  const wantsReturnAction =
    !isAskingReturnPolicy &&
    !wantsHuman &&
    (awaitingReturnOrder ||
      (awaitingOrderVerificationEmail && sequenceOrderIntent === 'return') ||
      (Boolean(detectedOrderNumber) && /\b(return|refund|exchange|send back|money back)\b/i.test(lower)) ||
      /\b(i want (?:to return|a refund|an exchange)|i'd like (?:to return|a refund|an exchange)|need (?:to return|a refund|an exchange)|return my order|exchange my order|initiate (?:a )?return|start (?:a )?return|request (?:a )?(?:return|refund|exchange)|process (?:a )?(?:return|refund|exchange)|refund my order|send back my order|order wapis|wapis karna|return karna|return karni|exchange karna|refund chahiye)\b/i.test(
        lower
      ));

  const awaitingAddressOrder =
    isBareOrderCode && sequenceOrderIntent === 'address' && !/\b(return|refund|cancel|track)\b/i.test(lower);
  const awaitingNewAddress =
    lastActions.includes('awaiting_new_address') &&
    !wantsReturnAction &&
    !isAskingReturnPolicy &&
    !wantsHuman &&
    Boolean(extractAddressChangeInput(msg, true));

  const wantsAddressChange =
    awaitingAddressOrder ||
    (awaitingOrderVerificationEmail && sequenceOrderIntent === 'address') ||
    awaitingNewAddress ||
    /\b(change|update|modify|edit).*(delivery address|shipping address|my address|order address)\b/i.test(lower);

  const isAskingHowToTrack =
    /\bhow (?:can|do) i track\b/i.test(lower) && !detectedOrderNumber;

  const isAskingCancelPolicy =
    /\b(how (?:do|can) i cancel|cancel(?:lation)? policy|can i cancel (?:an|my)? ?order)\b/i.test(lower) &&
    !detectedOrderNumber;

  const awaitingCancelOrder =
    isBareOrderCode && sequenceOrderIntent === 'cancel' && !/\b(return|refund|track|address)\b/i.test(lower);

  const wantsCancelAction =
    !isAskingCancelPolicy &&
    !wantsHuman &&
    (awaitingCancelOrder ||
      (awaitingOrderVerificationEmail && sequenceOrderIntent === 'cancel') ||
      (Boolean(detectedOrderNumber) && /\bcancel\b/i.test(lower)) ||
      /\b(cancel my order|cancel this order|cancel the order|i want to cancel|i'd like to cancel|please cancel.*order)\b/i.test(
        lower
      ));

  const hasTrackingFollowUpContext =
    sequenceOrderIntent === 'track' ||
    lastActions.includes('awaiting_order_for_tracking') ||
    lastActions.includes('awaiting_order_selection');

  const wantsTrackingStatus =
    !wantsReturnAction &&
    !isAskingHowToTrack &&
    !wantsAddressChange &&
    !wantsCancelAction &&
    ((Boolean(detectedOrderNumber) && !isBareOrderCode) ||
      (isBareOrderCode && sequenceOrderIntent === 'track') ||
      isOrderStatusOrTrackingIntent(msg, {
        hasTrackingFollowUpContext,
        hasOrderContext: Boolean(params.orderNumberContext),
        detectedOrderNumber,
        isBareOrderCode,
      }));

  const wantsCancelInfo =
    isAskingCancelPolicy ||
    (/\b(cancel(?:lation)?)\b/i.test(lower) && /\b(order|purchase|item|how)\b/i.test(lower));

  const isAskingHowToOrder =
    /\b(how (?:do|can|to)|can i)\s+(?:i\s+)?(?:order|buy|purchase|place an order|checkout|pay)\b/i.test(lower) &&
    !/\b(order\s+(?:this|it|now)|buy\s+(?:this|it|now)|place\s+(?:an?\s+)?order\s+(?:for|of))\b/i.test(lower);

  const wantsPlaceOrder =
    !wantsHuman &&
    !wantsReturnAction &&
    !isAskingReturnPolicy &&
    !wantsAddressChange &&
    !wantsCancelAction &&
    !wantsTrackingStatus &&
    !isAskingHowToTrack &&
    !isAskingCancelPolicy &&
    !isAskingHowToOrder &&
    (/\b(place (?:an? )?order|i want to (?:order|buy|purchase)|i'd like to (?:order|buy|purchase)|want to place an order|book (?:this|an?) order|checkout in chat|confirm (?:this |my )?order)\b/i.test(
      lower
    ) ||
      /^(?:please\s+)?(?:order|buy|purchase)\s+.+/i.test(lower) ||
      /\b(?:order|buy|purchase)\s+(?:this|it|that|now|the\s+[a-z0-9]|a\s+[a-z0-9]|an\s+[a-z0-9]|\d+\s+[a-z0-9])/i.test(
        lower
      ));

  const hasActiveOrderDraft = Boolean(params.pendingOrder);
  const isCancellingOrderDraft =
    hasActiveOrderDraft &&
    !detectedOrderNumber &&
    /^(?:cancel|stop|never ?mind|forget it|exit|abort|no|no thanks|don'?t order|cancel (?:this |the |my )?order)\b/i.test(
      lower.trim()
    );

  // Strict store/website domain classification (avoids false positives on math/science/off-topic questions)
  const storeCatalogTerms =
    /\b(khaddar|velvet|marina|dobby|cambric|cotton|satin|bedford|unstitched|blazers?|coats?|sweaters?|cardigans?|jackets?|dresses?|peshwas|pants|trousers?|shirts?|tops?|shawls?|perfumes?|fragrances?|scents?|mists?|rouge|echo|matcha|no\.?\s*9|west|ready to wear|pret|collections?|shopassist|outfits?|suits?|2-piece|3-piece|2pc|3pc)\b/i;
  const storeActionTerms =
    /\b(recommend|suggest|shipping|delivery|courier|payment|pay|stripe|visa|mastercard|cod|cash on delivery|coupon|promo|welcome10|contact|phone|email|address|store location|website|account|login|register|cart|bag|checkout|wishlist|policy|policies|faq|size guide|size chart|what sizes|catalog|category|categories|in stock|out of stock|cheapest|lowest(?:\s+pric(?:e|ed|es))?|lower\s+pric(?:e|ed|es)|highest(?:\s+pric(?:e|ed|es))?|higher\s+pric(?:e|ed|es)|most expensive|least expensive|affordable|inexpensive|priciest|costliest|new arrivals?|trending|special offers?|on sale|compare price)\b/i;
  const catalogQueryPhrasing =
    /\b(do you (have|sell|carry|offer)|what (products|items|suits|clothes|dresses|fragrances|sizes|colors)|show\s+(?:me|ready to wear|unstitched|west|fragrances?|perfumes?|khaddar|velvet|coats?|blazers?|suits?|shirts?|dresses?|items?|products?|highest|higher|lowest|lower|cheapest|most expensive|all)|(?:highest|higher|lowest|lower|cheapest|most expensive)\s+(?:pric(?:e|ed|es)\s+)?(?:product|products|item|items|suit|suits|fragrance|fragrances|outfit|outfits)|is .*\b(?:available|in stock)\b|price of|how much (is|are|for)|anything under|under \$|below \$|above \$|over \$|between \$|\$\s*\d+|usd\s*\d+)\b/i;

  const nonCatalogRetailTerms =
    /\b(shoes?|sneakers?|heels?|sandals?|boots?|flats?|loafers?|slippers?|footwear|bags?|handbags?|purses?|clutches?|totes?|backpacks?|wallets?|jewelry|jewellery|earrings?|necklaces?|bracelets?|rings?|watches?|sunglasses?|glasses?|eyewear|makeup|cosmetics?|lipstick|foundation|skincare|lotion|mens?|men's|boys?|kids?|children|baby|bedding|bedsheets?|curtains?|towels?|electronics?|laptops?|phones?|hoodies?|t-?shirts?|jeans)\b/i;

  const isWebsiteRelated =
    wantsHuman ||
    wantsPlaceOrder ||
    hasActiveOrderDraft ||
    wantsReturnAction ||
    isAskingReturnPolicy ||
    wantsTrackingStatus ||
    isAskingHowToTrack ||
    wantsAddressChange ||
    wantsCancelInfo ||
    storeCatalogTerms.test(lower) ||
    storeActionTerms.test(lower) ||
    catalogQueryPhrasing.test(lower) ||
    nonCatalogRetailTerms.test(lower) ||
    (/\b(it|this|this product|that|their|them|these|those|the product|the item|same product|first one|second one)\b/i.test(lower) &&
      /\b(price|cost|size|sizes|color|colors|stock|available|availability|material|detail|more)\b/i.test(lower) &&
      Boolean(activePageProduct || resolveReferencedProductFromHistory(liveCtx.products, params.history)));

  // --- HANDLE DIRECT IN-CHAT ORDER CANCELLATION (DRAFT) ---
  if (isCancellingOrderDraft) {
    return {
      reply: `No problem! I've cancelled your in-chat order draft. Let me know anytime if you'd like to browse products or start a new order.`,
      intent: 'direct_order',
      sources: [{ type: 'product', title: `${storeName} Product Catalog`, url: '/products' }],
      actionsTaken: ['cancel_order_draft'],
      pendingOrder: null,
      followUpSuggestions: liveCtx.dynamicFollowUps,
      escalated: false,
      resolved: true,
    };
  }

  // --- HANDLE DIRECT IN-CHAT ORDER PLACEMENT ---
  const shouldContinueOrderDraft =
    hasActiveOrderDraft &&
    !wantsHuman &&
    !detectedOrderNumber &&
    !isAskingReturnPolicy &&
    !isAskingHowToTrack &&
    !isAskingCancelPolicy;

  if (wantsPlaceOrder || shouldContinueOrderDraft) {
    const draft: IPendingOrderDraft = params.pendingOrder
      ? { ...params.pendingOrder }
      : { stage: 'collecting_product', paymentMethod: 'cod' };

    // Pre-fill logged-in user contact & default address once if available
    if (params.userId && (!draft.name || !draft.phone || !draft.street || !draft.city)) {
      const userDoc = await User.findById(params.userId)
        .select('name email phone addresses')
        .lean();
      if (userDoc) {
        if (!draft.name && userDoc.name) draft.name = userDoc.name;
        if (!draft.email && userDoc.email) draft.email = userDoc.email;
        if (!draft.phone && userDoc.phone) draft.phone = userDoc.phone;
        const defaultAddr =
          userDoc.addresses?.find((a) => a.isDefault) || userDoc.addresses?.[0];
        if (defaultAddr && !draft.street) {
          draft.street = defaultAddr.street;
          draft.city = defaultAddr.city;
          draft.province = defaultAddr.province || defaultAddr.city;
          draft.postalCode = defaultAddr.postalCode || '';
        }
      }
    }
    if (!draft.email && params.userEmail) draft.email = params.userEmail;
    if (!draft.name && params.userName) draft.name = params.userName;

    // 1. If awaiting final confirmation
    if (draft.stage === 'awaiting_confirmation') {
      const isConfirming =
        /^(?:yes|yeah|yep|yup|confirm|confirmed|confirm order|place order|place it|ok|okay|sure|go ahead|proceed|submit|do it|looks good|correct|that'?s right)\b/i.test(
          lower.trim()
        ) ||
        (/\b(confirm|place order|place it|go ahead)\b/i.test(lower) &&
          !/\b(change|edit|update|modify|wrong|different)\b/i.test(lower));

      if (isConfirming && draft.productId && draft.name && draft.phone && draft.street && draft.city) {
        const placed = await placeDirectChatOrder(draft, params, liveCtx.settings);
        if (!placed.ok) {
          return {
            reply: placed.error,
            intent: 'direct_order',
            sources: [{ type: 'product', title: `${storeName} Product Catalog`, url: '/products' }],
            actionsTaken: ['direct_order_stock_error'],
            pendingOrder: null,
            followUpSuggestions: liveCtx.dynamicFollowUps,
            escalated: false,
            resolved: false,
          };
        }

        const { orderSummary } = placed;
        actionsTaken.push(`place_order_ai:${orderSummary.orderNumber}`);
        return {
          reply: `Your order **${orderSummary.orderNumber}** has been placed and confirmed! Thank you for shopping with **${storeName}**.\n\n• **Total:** $${orderSummary.total.toLocaleString()} (Cash on Delivery)\n• **Tracking:** \`${orderSummary.trackingNumber || 'Pending'}\`\n• **Estimated Delivery:** ${orderSummary.estimatedDelivery || '3-5 business days'}`,
          intent: 'direct_order',
          sources: [
            {
              type: 'order',
              title: `Order ${orderSummary.orderNumber}`,
              url: `/track-order?order=${orderSummary.orderNumber}`,
            },
          ],
          actionsTaken,
          orderData: orderSummary,
          pendingOrder: null,
          followUpSuggestions: ['Track my order', 'Browse more products'],
          escalated: false,
          resolved: true,
        };
      }
    }

    // 2. Resolve product if not yet selected (or if user asked to switch product)
    if (!draft.productId) {
      const { product: matchedProd } = findOrderProduct(
        msg,
        liveCtx.products,
        activePageProduct,
        params.history
      );
      if (!matchedProd) {
        const inStock = liveCtx.products
          .filter((p) => p.stock > 0)
          .sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0))
          .slice(0, 4)
          .map(toProductCard);
        draft.stage = 'collecting_product';
        return {
          reply: `I'd love to place an order for you right here in chat! Which product would you like to order? You can tell me the product name (for example, **${inStock[0]?.name || 'ROUGE'}**).`,
          intent: 'direct_order',
          sources: [{ type: 'product', title: `${storeName} Product Catalog`, url: '/products' }],
          actionsTaken: ['direct_order_select_product'],
          suggestedProducts: inStock.length > 0 ? inStock : undefined,
          pendingOrder: draft,
          followUpSuggestions: inStock.slice(0, 3).map((p) => `Order ${p.name}`),
          escalated: false,
          resolved: false,
        };
      }

      if (matchedProd.stock <= 0) {
        const alternatives = liveCtx.products
          .filter((p) => p.stock > 0 && p.slug !== matchedProd.slug)
          .slice(0, 4)
          .map(toProductCard);
        return {
          reply: `**${matchedProd.name}** is currently out of stock, so I can't place an order for it right now. Here are similar in-stock options you can order instead:`,
          intent: 'direct_order',
          sources: [{ type: 'product', title: `${storeName} Product Catalog`, url: '/products' }],
          actionsTaken: ['direct_order_out_of_stock'],
          suggestedProducts: alternatives.length > 0 ? alternatives : undefined,
          pendingOrder: { stage: 'collecting_product', paymentMethod: 'cod' },
          followUpSuggestions: alternatives.slice(0, 3).map((p) => `Order ${p.name}`),
          escalated: false,
          resolved: false,
        };
      }

      draft.productId = String(matchedProd._id);
      draft.productSlug = matchedProd.slug;
      draft.productName = matchedProd.name;
      draft.price = matchedProd.price;
      draft.image = matchedProd.images[0] || '';
      draft.sku = matchedProd.sku;
      if (matchedProd.sizes?.length === 1) draft.size = matchedProd.sizes[0];
      if (!matchedProd.sizes?.length) draft.size = 'Standard';
      if (matchedProd.colors?.length === 1) draft.color = matchedProd.colors[0];
    }

    const selectedProduct =
      liveCtx.products.find((p) => String(p._id) === draft.productId || p.slug === draft.productSlug) ||
      null;

    if (!selectedProduct || selectedProduct.stock <= 0) {
      return {
        reply: `**${draft.productName || 'This item'}** is currently out of stock. Please pick another product you'd like to order.`,
        intent: 'direct_order',
        sources: [{ type: 'product', title: `${storeName} Product Catalog`, url: '/products' }],
        actionsTaken: ['direct_order_out_of_stock'],
        pendingOrder: null,
        followUpSuggestions: liveCtx.dynamicFollowUps,
        escalated: false,
        resolved: false,
      };
    }

    // 3. Extract quantity, size, color, and contact/shipping fields from current message
    const qty = extractOrderQuantity(msg, draft.stage === 'collecting_variant');
    if (qty !== undefined) {
      if (qty > selectedProduct.stock) {
        return {
          reply: `We don't have enough availability for **${qty}** units of **${selectedProduct.name}** right now. Please try a smaller quantity.`,
          intent: 'direct_order',
          sources: [{ type: 'product', title: selectedProduct.name, url: `/products/${selectedProduct.slug}` }],
          actionsTaken: ['direct_order_qty_limit'],
          pendingOrder: draft,
          escalated: false,
          resolved: false,
        };
      }
      draft.quantity = qty;
    } else if (!draft.quantity) {
      draft.quantity = 1;
    }

    const { size, color } = extractOrderSizeAndColor(msg, selectedProduct);
    if (size) draft.size = size;
    if (color) draft.color = color;

    const extracted = extractOrderContactAndAddress(
      rawMsg,
      draft,
      draft.stage === 'collecting_details' || draft.stage === 'awaiting_confirmation'
    );
    if (extracted.name) draft.name = extracted.name;
    if (extracted.email) draft.email = extracted.email;
    if (extracted.phone) draft.phone = extracted.phone;
    if (extracted.street) draft.street = extracted.street;
    if (extracted.city) draft.city = extracted.city;
    if (extracted.province) draft.province = extracted.province;
    if (extracted.postalCode) draft.postalCode = extracted.postalCode;
    if (extracted.couponCode) draft.couponCode = extracted.couponCode;

    // 4. Ask for size if multiple sizes exist and none chosen yet
    if (!draft.size && selectedProduct.sizes?.length > 1) {
      draft.stage = 'collecting_variant';
      return {
        reply: `Great choice! **${selectedProduct.name}** ($${selectedProduct.price.toLocaleString()}) is available in sizes: **${selectedProduct.sizes.join(', ')}**.\n\nWhich **size** (and quantity if more than 1) would you like?`,
        intent: 'direct_order',
        sources: [{ type: 'product', title: selectedProduct.name, url: `/products/${selectedProduct.slug}` }],
        actionsTaken: ['direct_order_need_size'],
        suggestedProducts: [toProductCard(selectedProduct)],
        pendingOrder: draft,
        followUpSuggestions: selectedProduct.sizes.slice(0, 3).map((s) => `Size ${s}`),
        escalated: false,
        resolved: false,
      };
    }

    // 5. Check for missing customer/delivery details
    const missingFields: string[] = [];
    if (!draft.name) missingFields.push('**Full Name**');
    if (!draft.phone) missingFields.push('**Phone Number**');
    if (!draft.street || !draft.city) missingFields.push('**Delivery Address** (Street & City)');

    if (missingFields.length > 0) {
      draft.stage = 'collecting_details';
      const variantLabel = [draft.size, draft.color].filter(Boolean).join(', ');
      return {
        reply:
          `Got it — **${selectedProduct.name}**${variantLabel ? ` (${variantLabel})` : ''} × ${draft.quantity} ($${(selectedProduct.price * (draft.quantity || 1)).toLocaleString()}).\n\n` +
          `To prepare your order for confirmation, please share your:\n` +
          missingFields.map((f) => `• ${f}`).join('\n') +
          (!draft.email ? `\n• **Email** (optional, for order confirmation)` : '') +
          `\n\nYou can reply in one message, e.g. *"Name: Ali Khan, Phone: 03001234567, Email: ali@example.com, Address: 12 Main St, Lahore"*.`,
        intent: 'direct_order',
        sources: [{ type: 'product', title: selectedProduct.name, url: `/products/${selectedProduct.slug}` }],
        actionsTaken: ['direct_order_need_details'],
        pendingOrder: draft,
        followUpSuggestions: ['Cancel order'],
        escalated: false,
        resolved: false,
      };
    }

    // 6. All details collected -> ask for explicit confirmation before placing order
    draft.stage = 'awaiting_confirmation';
    return {
      reply: buildOrderConfirmationReply(draft, liveCtx.settings),
      intent: 'direct_order',
      sources: [{ type: 'product', title: selectedProduct.name, url: `/products/${selectedProduct.slug}` }],
      actionsTaken: ['direct_order_awaiting_confirmation'],
      pendingOrder: draft,
      followUpSuggestions: ['Confirm order', 'Cancel'],
      escalated: false,
      resolved: false,
    };
  }

  // --- HANDLE EXPLICIT ESCALATION ---
  if (wantsHuman) {
    const rawOrder = await lookupOrder(activeOrderContext, params.userId, params.userEmail);
    const guestVerificationEmail = getGuestVerificationEmailFromContext(
      rawMsg,
      params.history,
      params.verifiedGuestEmail
    );
    const orderAccess = rawOrder
      ? verifyOrderOwnership({
        orderUserId: rawOrder.user ? String(rawOrder.user) : null,
        orderGuestEmail: rawOrder.guestEmail,
        orderShippingEmail: rawOrder.shippingAddress?.email,
        sessionUserId: params.userId,
        sessionEmail: params.userEmail,
        guestVerificationEmail,
      })
      : 'unauthorized';
    const order = orderAccess === 'authorized' ? rawOrder : null;
    const providedEmail = extractEmailAddress(rawMsg);
    const supportAddr = (liveCtx.settings?.supportEmail || 'wecare@shopassistai.com').toLowerCase();
    const candidateEmail =
      providedEmail ||
      (params.userEmail && params.userEmail.toLowerCase() !== supportAddr ? params.userEmail : undefined) ||
      order?.guestEmail ||
      order?.shippingAddress?.email;

    if (!candidateEmail) {
      actionsTaken.push('awaiting_email_for_ticket');
      return {
        reply: `I'll connect you with our customer care team right away. Please share your **email address** so our support team can create your ticket and reply directly to your inbox.`,
        intent: 'escalation',
        sources: [{ type: 'faq', title: `${storeName} Support Desk`, url: '/contact' }],
        actionsTaken,
        orderData: order ? formatOrderSummary(order) : undefined,
        followUpSuggestions: liveCtx.dynamicFollowUps,
        escalated: false,
        resolved: false,
      };
    }

    const ticketNumber = `TKT-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;
    const summaryText = [
      ...(params.history || []).slice(-4).map((m) => `${m.role.toUpperCase()}: ${m.content}`),
      `USER: ${rawMsg}`,
    ].join('\n');

    await Ticket.create({
      ticketNumber,
      user: params.userId || undefined,
      guestEmail: candidateEmail,
      guestName: params.userName || order?.shippingAddress?.name || 'Store Visitor',
      subject: order ? `Support Escalation — Order ${order.orderNumber}` : `Customer Support Escalation`,
      category: order ? 'order' : 'general',
      status: 'open',
      priority: /urgent|damaged|fraud|angry|wrong/i.test(lower) ? 'high' : 'medium',
      relatedOrder: order?._id,
      aiSessionId: params.sessionId,
      messages: [
        {
          sender: 'ai',
          content: `Conversation summary escalated by ${storeName.endsWith('AI') ? storeName : `${storeName} AI`}:\n\n${summaryText}`,
          timestamp: new Date(),
        },
      ],
    });

    actionsTaken.push(`create_ticket:${ticketNumber}`);
    await sendStoreEmail({
      to: candidateEmail,
      subject: `Support Ticket Created (${ticketNumber}) | ${storeName}`,
      type: 'ticket_created',
      referenceNumber: ticketNumber,
      orderNumber: order?.orderNumber,
      title: 'Support Ticket Created',
      subtitle: `Reference ${ticketNumber} has been assigned to our support team.`,
      bodyHtml: `<p>Our customer care specialist has received your conversation summary and will reply directly to <strong>${candidateEmail}</strong> shortly.</p>`,
    });

    return {
      reply: `I've escalated your case and created Support Ticket **${ticketNumber}** with a summary of our conversation${order ? ` linked to Order **${order.orderNumber}**` : ''
        }.\n\nOur customer care team will reply directly to **${candidateEmail}** (from ${liveCtx.settings?.supportEmail || 'wecare@shopassistai.com'}) shortly.`,
      intent: 'escalation',
      sources: [{ type: 'faq', title: `${storeName} Support Desk`, url: '/contact' }],
      actionsTaken,
      ticketNumber,
      orderData: order ? formatOrderSummary(order) : undefined,
      followUpSuggestions: liveCtx.dynamicFollowUps,
      escalated: true,
      resolved: true,
    };
  }

  // --- HANDLE RETURN / REFUND ACTION ---
  if (wantsReturnAction) {
    const dbPolicies = await getPoliciesFromDB('returns');
    dbPolicies.slice(0, 2).forEach((p) =>
      sources.push({
        type: 'policy',
        title: p.title,
        url: p.id === 'refund-1' ? '/policies/returns#refunds' : `/policies/${p.slug}`,
      })
    );

    let targetOrderNum = activeOrderContext;
    if (!targetOrderNum) {
      const latestOrder = await lookupOrder(null, params.userId, params.userEmail, ['delivered']);
      if (latestOrder) targetOrderNum = latestOrder.orderNumber;
    }

    if (!targetOrderNum) {
      actionsTaken.push('awaiting_order_for_return');
      return {
        reply: `I can verify your **${returnWindowDays}-day** return eligibility and submit a return & refund request for Admin approval right away. Please share your **Order Number** (for example \`SA-2026-1002\`).`,
        intent: 'return_request',
        sources: sources.length > 0 ? sources : [{ type: 'policy', title: 'Returns & Exchanges', url: '/policies/returns' }],
        actionsTaken,
        followUpSuggestions: ['View Return Policy', 'Track my order', 'Talk to support specialist'],
        escalated: false,
        resolved: false,
      };
    }

    const returnOrderDoc = await lookupOrder(targetOrderNum, params.userId, params.userEmail);
    const returnGuestEmail = getGuestVerificationEmailFromContext(
      rawMsg,
      params.history,
      params.verifiedGuestEmail
    );
    if (returnOrderDoc) {
      const access = verifyOrderOwnership({
        orderUserId: returnOrderDoc.user ? String(returnOrderDoc.user) : null,
        orderGuestEmail: returnOrderDoc.guestEmail,
        orderShippingEmail: returnOrderDoc.shippingAddress?.email,
        sessionUserId: params.userId,
        sessionEmail: params.userEmail,
        guestVerificationEmail: returnGuestEmail,
      });
      if (access !== 'authorized') {
        return buildOrderVerificationFailureResult({
          access,
          orderNumber: returnOrderDoc.orderNumber,
          intent: 'return_request',
          sources,
          actionsTaken,
        });
      }
    }

    const result = await createReturnWorkflow({
      orderNumber: targetOrderNum,
      reason: msg,
      returnWindowDays,
      storeName,
      userId: params.userId,
      email: params.userEmail,
    });

    if (result.returnData) {
      actionsTaken.push(`create_return:${result.returnData.returnNumber}`);
      if (result.returnData.refundReference) {
        actionsTaken.push(`initiate_refund:${result.returnData.refundReference}`);
      }
      actionsTaken.push('notify_support_team');
    }

    return {
      reply: result.reasonMessage,
      intent: 'return_request',
      sources,
      actionsTaken,
      returnData: result.returnData,
      verifiedGuestEmail: !params.userId ? returnGuestEmail : undefined,
      followUpSuggestions: result.eligible
        ? ['Track another order', 'Browse Ready to Wear', 'View Return Policy']
        : ['Talk to support specialist', 'Track my order', 'View Return Policy'],
      escalated: false,
      resolved: result.eligible,
    };
  }

  // --- HANDLE ADDRESS CHANGE ---
  if (wantsAddressChange) {
    const dbShipping = await getPoliciesFromDB('shipping');
    const addrPolicy = dbShipping.find((p) => p.id === 'shipping-2') || dbShipping[0];
    if (addrPolicy) {
      sources.push({ type: 'policy', title: addrPolicy.title, url: '/policies/shipping' });
    }

    let order = await lookupOrder(
      activeOrderContext,
      params.userId,
      params.userEmail,
      ['pending', 'confirmed']
    );
    if (!order && !activeOrderContext) {
      order = await lookupOrder(null, params.userId, params.userEmail, ['processing', 'shipped']);
    }

    if (!order) {
      actionsTaken.push('awaiting_order_for_address');
      return {
        reply: `${addrPolicy?.summary || 'Delivery addresses can be updated before dispatch.'}\n\nPlease share your **Order Number** (for example \`SA-2026-1003\`) and the new street address so I can update it or check its dispatch status.`,
        intent: 'shipping_policy',
        sources,
        actionsTaken,
        followUpSuggestions: ['How can I track my order?', 'Talk to support specialist'],
        escalated: false,
        resolved: false,
      };
    }

    const addrGuestEmail = getGuestVerificationEmailFromContext(
      rawMsg,
      params.history,
      params.verifiedGuestEmail
    );
    const addrAccess = verifyOrderOwnership({
      orderUserId: order.user ? String(order.user) : null,
      orderGuestEmail: order.guestEmail,
      orderShippingEmail: order.shippingAddress?.email,
      sessionUserId: params.userId,
      sessionEmail: params.userEmail,
      guestVerificationEmail: addrGuestEmail,
    });
    if (addrAccess !== 'authorized') {
      return buildOrderVerificationFailureResult({
        access: addrAccess,
        orderNumber: order.orderNumber,
        intent: 'shipping_policy',
        sources,
        actionsTaken,
      });
    }

    if (['pending', 'confirmed'].includes(order.status)) {
      const parsedAddr = extractAddressChangeInput(rawMsg, awaitingNewAddress);
      if (parsedAddr) {
        const writableOrder = await Order.findById(order._id);
        if (writableOrder && ['pending', 'confirmed'].includes(writableOrder.status)) {
          writableOrder.shippingAddress.street = parsedAddr.street;
          if (parsedAddr.city) {
            writableOrder.shippingAddress.city = parsedAddr.city;
          }
          const updatedAddrLabel = `${writableOrder.shippingAddress.street}, ${writableOrder.shippingAddress.city}`;
          writableOrder.statusHistory.push({
            status: writableOrder.status,
            timestamp: new Date(),
            note: `Delivery address updated via AI Support to ${updatedAddrLabel}`,
          });
          await writableOrder.save();

          const recipientEmail = writableOrder.guestEmail || writableOrder.shippingAddress.email;
          if (recipientEmail) {
            await sendOrderTrackingEmail({
              orderNumber: writableOrder.orderNumber,
              email: recipientEmail,
              customerName: writableOrder.shippingAddress.name,
              status: writableOrder.status,
              trackingNumber: writableOrder.trackingNumber,
              carrier: writableOrder.trackingCarrier,
              note: `Delivery address updated to ${updatedAddrLabel}`,
            });
            actionsTaken.push('email_customer_address_update');
          }

          const refreshedOrder = await Order.findById(writableOrder._id)
            .populate('items.product', 'name slug images')
            .lean();
          actionsTaken.push(`update_delivery_address:${writableOrder.orderNumber}`);

          return {
            reply: `Done! I've updated the delivery address for Order **${writableOrder.orderNumber}** to **${updatedAddrLabel}** and sent a confirmation update${recipientEmail ? ` to **${recipientEmail}**` : ''}.`,
            intent: 'order_tracking',
            sources: [
              ...sources,
              { type: 'order', title: `Order ${writableOrder.orderNumber}`, url: `/track-order?order=${writableOrder.orderNumber}` },
            ],
            actionsTaken,
            orderData: refreshedOrder ? formatOrderSummary(refreshedOrder) : formatOrderSummary(order),
            followUpSuggestions: ['Track my order', 'View Shipping Policy', 'Browse Ready to Wear'],
            escalated: false,
            resolved: true,
          };
        }
      }

      actionsTaken.push(`address_change_eligible:${order.orderNumber}`);
      actionsTaken.push('awaiting_new_address');
      return {
        reply: `Yes — Order **${order.orderNumber}** is currently **${order.status.toUpperCase()}** and has not shipped yet.\n\n**Current Delivery Address:** ${order.shippingAddress.street}, ${order.shippingAddress.city}\n\nReply right here with your new delivery address (for example: *"Update address to 124 Mercer Street, SoHo, New York"*), or update it directly on the **Track Order** page.`,
        intent: 'order_tracking',
        sources: [
          ...sources,
          { type: 'order', title: `Order ${order.orderNumber}`, url: `/track-order?order=${order.orderNumber}` },
        ],
        actionsTaken,
        orderData: formatOrderSummary(order),
        followUpSuggestions: ['View Shipping & Returns', 'Talk to support specialist'],
        escalated: false,
        resolved: true,
      };
    }

    if (['processing', 'shipped'].includes(order.status)) {
      return {
        reply: `Order **${order.orderNumber}** is already **${order.status.toUpperCase()}**${order.trackingNumber ? ` (Tracking: ${order.trackingNumber})` : ''
          }. Since it has moved past the pre-dispatch stage, please connect with our support team so we can request a courier redirection.`,
        intent: 'shipping_policy',
        sources,
        actionsTaken,
        orderData: formatOrderSummary(order),
        followUpSuggestions: ['Talk to support specialist', 'View Shipping Policy'],
        escalated: false,
        resolved: true,
      };
    }

    return {
      reply: `Order **${order.orderNumber}** is currently **${order.status.toUpperCase()}**, so its delivery address can no longer be modified.${order.status === 'delivered'
        ? ' If you need to return or exchange an item from this order, I can help check return eligibility.'
        : ''
        }`,
      intent: 'shipping_policy',
      sources,
      actionsTaken,
      orderData: formatOrderSummary(order),
      followUpSuggestions:
        order.status === 'delivered'
          ? [`Return order ${order.orderNumber}`, 'Talk to support specialist']
          : ['Track another order', 'Talk to support specialist'],
      escalated: false,
      resolved: true,
    };
  }

  // --- HANDLE "HOW CAN I TRACK MY ORDER?" ---
  if (isAskingHowToTrack) {
    const latestOrder = params.userId || params.userEmail ? await lookupOrder(null, params.userId, params.userEmail) : null;
    const baseGuide =
      `You can track your order anytime in three ways:\n` +
      `1. **Track Order Page** — Open Track Order, enter your **Order Number** (e.g., \`SA-2026-1001\`) and checkout **Email Address** to see live courier status.\n` +
      `2. **Your Account** — Sign in and open **Profile & Orders** for full order history and status updates.\n` +
      `3. **Right Here in Chat** — Paste your order number here and I’ll check your order details right away!`;

    if (latestOrder) {
      const summary = formatOrderSummary(latestOrder);
      actionsTaken.push(`track_order:${latestOrder.orderNumber}`);
      return {
        reply: `${baseGuide}\n\nI also checked your most recent order **${summary.orderNumber}** — status is **${summary.status.toUpperCase()}** (${summary.carrier || 'UPS Express'}: \`${summary.trackingNumber || 'Pending'}\`).`,
        intent: 'order_tracking',
        sources: [{ type: 'order', title: `Order ${latestOrder.orderNumber}`, url: `/track-order?order=${latestOrder.orderNumber}` }],
        actionsTaken,
        orderData: summary,
        followUpSuggestions: ['View Shipping & Returns', 'Browse Ready to Wear'],
        escalated: false,
        resolved: true,
      };
    }

    return {
      reply: baseGuide,
      intent: 'order_tracking',
      sources: [{ type: 'policy', title: 'Shipping & Order Tracking', url: '/track-order' }],
      actionsTaken: ['tracking_guide'],
      followUpSuggestions: ['View Shipping & Returns', 'Browse Ready to Wear'],
      escalated: false,
      resolved: true,
    };
  }

  // --- HANDLE ORDER CANCELLATION REQUEST (PENDING ADMIN APPROVAL) ---
  if (wantsCancelAction) {
    const candidate = await lookupOrder(
      activeOrderContext,
      params.userId,
      params.userEmail,
      ['pending', 'confirmed']
    );
    const orderDoc = candidate ? await Order.findById(candidate._id) : null;

    if (!orderDoc) {
      actionsTaken.push('awaiting_order_for_cancel');
      return {
        reply: activeOrderContext
          ? `I couldn't find an order matching **${activeOrderContext}**. Please double-check your order number.`
          : `I can submit a cancellation & refund request for eligible pre-dispatch orders for Admin approval. Please share your **Order Number** (such as \`SA-2026-1003\`).`,
        intent: 'order_tracking',
        sources: [{ type: 'policy', title: 'Order Tracking & Cancellation', url: '/track-order' }],
        actionsTaken,
        followUpSuggestions: ['Where is my order?', 'How do I get a refund?', 'Talk to support specialist'],
        escalated: false,
        resolved: false,
      };
    }

    const cancelGuestEmail = getGuestVerificationEmailFromContext(
      rawMsg,
      params.history,
      params.verifiedGuestEmail
    );
    const cancelAccess = verifyOrderOwnership({
      orderUserId: orderDoc.user ? String(orderDoc.user) : null,
      orderGuestEmail: orderDoc.guestEmail,
      orderShippingEmail: orderDoc.shippingAddress?.email,
      sessionUserId: params.userId,
      sessionEmail: params.userEmail,
      guestVerificationEmail: cancelGuestEmail,
    });
    if (cancelAccess !== 'authorized') {
      return buildOrderVerificationFailureResult({
        access: cancelAccess,
        orderNumber: orderDoc.orderNumber,
        intent: 'order_tracking',
        sources: [{ type: 'policy', title: 'Order Tracking & Cancellation', url: '/track-order' }],
        actionsTaken,
      });
    }

    if (orderDoc.status === 'cancelled' || orderDoc.status === 'refunded') {
      const refreshed = await Order.findById(orderDoc._id).populate('items.product', 'name slug images').lean();
      return {
        reply: `Order **${orderDoc.orderNumber}** is already **${orderDoc.status.toUpperCase()}** (Payment: **${orderDoc.paymentStatus.toUpperCase()}**).`,
        intent: 'order_tracking',
        sources: [{ type: 'order', title: `Order ${orderDoc.orderNumber}`, url: `/track-order?order=${orderDoc.orderNumber}` }],
        actionsTaken: [`track_order:${orderDoc.orderNumber}`],
        orderData: refreshed ? formatOrderSummary(refreshed) : formatOrderSummary(candidate!),
        followUpSuggestions: ['Track another order', 'Browse Ready to Wear'],
        escalated: false,
        resolved: true,
      };
    }

    if (!['pending', 'confirmed'].includes(orderDoc.status)) {
      return {
        reply: `Order **${orderDoc.orderNumber}** is currently **${orderDoc.status.toUpperCase()}** and has already moved past the pre-dispatch stage. Once delivered, you can submit a return & refund request for Admin approval, or connect with our support team now.`,
        intent: 'shipping_policy',
        sources: [{ type: 'order', title: `Order ${orderDoc.orderNumber}`, url: `/track-order?order=${orderDoc.orderNumber}` }],
        actionsTaken,
        orderData: formatOrderSummary(candidate!),
        followUpSuggestions: ['Talk to support specialist', 'View Return Policy'],
        escalated: false,
        resolved: true,
      };
    }

    const existingPending = await Return.findOne({
      order: orderDoc._id,
      status: { $in: ['pending', 'approved'] },
    }).lean();

    if (existingPending) {
      const refreshed = await Order.findById(orderDoc._id).populate('items.product', 'name slug images').lean();
      return {
        reply: `A cancellation & refund request (**${existingPending.returnNumber}**) for Order **${orderDoc.orderNumber}** is already **pending Admin approval**. Once approved by Admin, your refund will be updated on your order.`,
        intent: 'order_tracking',
        sources: [{ type: 'order', title: `Order ${orderDoc.orderNumber}`, url: `/track-order?order=${orderDoc.orderNumber}` }],
        actionsTaken: [`cancel_request_pending:${orderDoc.orderNumber}`],
        orderData: refreshed ? formatOrderSummary(refreshed) : formatOrderSummary(candidate!),
        returnData: {
          returnNumber: existingPending.returnNumber,
          orderNumber: orderDoc.orderNumber,
          status: existingPending.status,
          refundAmount: existingPending.refundAmount,
          refundStatus: existingPending.refundStatus,
        },
        followUpSuggestions: ['Track my order', 'Browse Ready to Wear'],
        escalated: false,
        resolved: true,
      };
    }

    const cancelReqNumber = `RET-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;
    const createdCancelReq = await Return.create({
      returnNumber: cancelReqNumber,
      order: orderDoc._id,
      orderNumber: orderDoc.orderNumber,
      user: orderDoc.user || params.userId,
      customerEmail:
        orderDoc.guestEmail || orderDoc.shippingAddress.email || params.userEmail || 'guest@shopassistai.com',
      customerName: orderDoc.shippingAddress.name,
      items: orderDoc.items.map((item) => ({
        product: item.product,
        name: item.name,
        quantity: item.quantity,
        price: item.price,
        reason: 'Order cancellation requested via AI Support',
        condition: 'unopened',
      })),
      reason: `Order cancellation & refund requested via AI Support: ${msg}`,
      description: `Pre-dispatch cancellation request submitted via AI Support — awaiting Admin approval.`,
      status: 'pending',
      refundAmount: orderDoc.total,
      refundStatus: 'pending',
      refundMethod: orderDoc.paymentMethod || 'online',
      initiatedByAI: true,
      statusHistory: [
        {
          status: 'pending',
          timestamp: new Date(),
          note: 'Cancellation & refund request created by AI Support (awaiting admin approval)',
        },
      ],
    });

    orderDoc.statusHistory.push({
      status: orderDoc.status,
      timestamp: new Date(),
      note: `Cancellation & refund request ${cancelReqNumber} submitted via AI Support (pending admin approval)`,
    });
    await orderDoc.save();

    await Ticket.create({
      ticketNumber: `TKT-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`,
      user: orderDoc.user || params.userId,
      guestEmail: orderDoc.guestEmail || orderDoc.shippingAddress.email || 'guest@shopassistai.com',
      guestName: orderDoc.shippingAddress.name,
      subject: `Cancellation & Refund Request (Pending Admin Approval) — ${cancelReqNumber} (${orderDoc.orderNumber})`,
      category: 'order',
      status: 'open',
      priority: 'high',
      relatedOrder: orderDoc._id,
      relatedReturn: createdCancelReq._id,
      messages: [
        {
          sender: 'ai',
          content: `Customer requested cancellation & refund for Order ${orderDoc.orderNumber} ($${orderDoc.total.toLocaleString()}). Request ${cancelReqNumber} is awaiting Admin approval.`,
          timestamp: new Date(),
        },
      ],
    });

    const refreshed = await Order.findById(orderDoc._id).populate('items.product', 'name slug images').lean();
    actionsTaken.push(`request_cancel:${orderDoc.orderNumber}`);
    actionsTaken.push('notify_support_team');

    return {
      reply: `Your cancellation & refund request (**${cancelReqNumber}**) for Order **${orderDoc.orderNumber}** has been submitted for **Admin approval**.\n\n**Order Status:** \`${orderDoc.status}\` · **Payment Status:** \`${orderDoc.paymentStatus}\`\nOur admin team will review your request and update the refund status once approved.`,
      intent: 'order_tracking',
      sources: [{ type: 'order', title: `Order ${orderDoc.orderNumber}`, url: `/track-order?order=${orderDoc.orderNumber}` }],
      actionsTaken,
      orderData: refreshed ? formatOrderSummary(refreshed) : formatOrderSummary(candidate!),
      returnData: {
        returnNumber: cancelReqNumber,
        orderNumber: orderDoc.orderNumber,
        status: 'pending',
        refundAmount: orderDoc.total,
        refundStatus: 'pending',
      },
      followUpSuggestions: ['Browse Ready to Wear', 'View Return Policy'],
      escalated: false,
      resolved: true,
    };
  }

  // --- BARE ORDER CODE WITHOUT PRIOR CONTEXT: VERIFY IN MONGODB, DO NOT EXPOSE ORDER DETAILS YET ---
  if (isBareOrderCode && sequenceOrderIntent === 'none' && detectedOrderNumber) {
    if (!resolvedOrderExists) {
      actionsTaken.push(`order_not_found:${detectedOrderNumber}`);
      return {
        reply: `I couldn't find an order matching **${detectedOrderNumber}** in our store records. Please double-check your order number (for example \`SA-2026-1001\`) and share it again.`,
        intent: 'order_tracking',
        sources: [],
        actionsTaken,
        followUpSuggestions: ['How can I track my order?', 'Talk to support specialist'],
        escalated: false,
        resolved: false,
      };
    }
    actionsTaken.push(`awaiting_order_intent:${detectedOrderNumber}`);
    return {
      reply: `I've noted Order **${detectedOrderNumber}**. What would you like me to help you with — **check its status**, **update the delivery address**, **request a return/refund**, or **cancel the order**?`,
      intent: 'order_tracking',
      sources: [],
      actionsTaken,
      followUpSuggestions: [
        `Track ${detectedOrderNumber}`,
        `Return ${detectedOrderNumber}`,
        `Cancel ${detectedOrderNumber}`,
        `Change address for ${detectedOrderNumber}`,
      ],
      escalated: false,
      resolved: false,
    };
  }

  // --- HANDLE LIVE ORDER STATUS TRACKING ---
  if (wantsTrackingStatus) {
    const dbShipping = await getPoliciesFromDB('shipping');
    if (dbShipping[0]) {
      sources.push({ type: 'policy', title: dbShipping[0].title, url: '/policies/shipping' });
    }

    const preferActive = /\b(not arrived|has not arrived|where is|delayed|pending|check it|waiting|nahi aya|nahi aaya|nahi mila|nahi mili|kahan|on the way)\b/i.test(
      lower
    );
    const { timeHint, selectionIndex } = extractOrderTimeAndSelectionHints(msg);
    const guestVerificationEmail = getGuestVerificationEmailFromContext(
      rawMsg,
      params.history,
      params.verifiedGuestEmail
    );

    const toolResult = await executeAuthorizedOrderTool({
      toolName: selectOrderToolName(msg),
      orderNumber: activeOrderContext,
      timeHint,
      selectionIndex,
      userId: params.userId,
      userEmail: params.userEmail,
      guestVerificationEmail,
      preferActive,
    });

    const toolChatRes = buildOrderToolChatResult({
      toolResult,
      sources,
      actionsTaken,
      queryContext: activeOrderContext,
    });
    if (toolResult.kind === 'ok' && !params.userId && guestVerificationEmail) {
      toolChatRes.verifiedGuestEmail = guestVerificationEmail;
    }
    return toolChatRes;
  }

  // --- PREPARE PRODUCT & POLICY MATCHES ---
  const catalogResult = isWebsiteRelated
    ? searchCatalogProducts(
      msg,
      liveCtx.products,
      liveCtx.categories,
      activePageProduct
        ? [
          ...(params.history || []),
          { role: 'assistant', content: `Currently viewing product ${activePageProduct.name} (${activePageProduct.sku})` },
        ]
        : params.history
    )
    : {
      matches: [],
      exactFollowUpMatch: null,
      specificSearchMissed: false,
      budget: {},
      saleRequested: false,
      wantsCheapest: false,
      wantsMostExpensive: false,
    };

  const matchedPolicies = isWebsiteRelated ? await matchPoliciesFromDB(msg) : [];
  const budget = catalogResult.budget.max;

  // --- FAST-PATH DETERMINISTIC STORE ANSWERS (<50ms, zero external LLM latency) ---

  const lowerWithoutCod = lower.replace(/\bcash on delivery\b/gi, '');
  const wantsShippingInfo = /\b(shipping|delivery|courier|free shipping|shipping cost|shipping fee|delivery charges|express|how long.*deliver)\b/i.test(lowerWithoutCod);
  const wantsPaymentInfo = /\b(payment|pay|stripe|credit card|debit card|visa|mastercard|cod|cash on delivery)\b/i.test(lower);
  const wantsPromoInfo = /\b(coupon|promo ?code|voucher|discount code|welcome10)\b/i.test(lower);

  // A. Direct follow-up about previously shown/mentioned product(s) ("what sizes does it come in?" / "what is their price?")
  const pluralHistoryProds =
    /\b(their|them|these|those)\b/i.test(lower) &&
      /\b(price|cost|size|sizes|color|colors|stock|available|availability)\b/i.test(lower)
      ? resolveReferencedProductsFromHistory(liveCtx.products, params.history)
      : [];

  if (
    pluralHistoryProds.length > 1 &&
    !isAskingReturnPolicy &&
    !wantsHuman &&
    !wantsAddressChange &&
    !wantsShippingInfo &&
    !wantsPaymentInfo &&
    !wantsPromoInfo
  ) {
    const cards = pluralHistoryProds.slice(0, 4).map(toProductCard);
    const priceLines = pluralHistoryProds
      .slice(0, 4)
      .map((p) => {
        const was = p.comparePrice && p.comparePrice > p.price ? ` (was $${p.comparePrice.toLocaleString()})` : '';
        return `• **${p.name}** — **$${p.price.toLocaleString()}**${was}`;
      })
      .join('\n');
    actionsTaken.push(`product_followup:count=${cards.length}`);
    actionsTaken.push(`suggested_slugs:${cards.map((c) => c.slug).join(',')}`);
    sources.push({ type: 'product', title: `${storeName} Product Catalog`, url: '/products' });
    return {
      reply: `Here are the live prices for those items from **${storeName}**:\n\n${priceLines}`,
      intent: 'product_recommendation',
      sources,
      actionsTaken,
      suggestedProducts: cards,
      followUpSuggestions: liveCtx.dynamicFollowUps,
      escalated: false,
      resolved: true,
    };
  }

  if (
    catalogResult.exactFollowUpMatch &&
    !isAskingReturnPolicy &&
    !wantsHuman &&
    !wantsAddressChange &&
    !wantsShippingInfo &&
    !wantsPaymentInfo &&
    !wantsPromoInfo
  ) {
    const p = catalogResult.exactFollowUpMatch;
    actionsTaken.push(`product_followup:${p.sku}`);
    actionsTaken.push(`suggested_slugs:${p.slug}`);
    sources.push({ type: 'product', title: p.name, url: `/products/${p.slug}` });
    return {
      reply: formatProductDetailsAnswer(p),
      intent: 'product_recommendation',
      sources,
      actionsTaken,
      suggestedProducts: [toProductCard(p)],
      followUpSuggestions: liveCtx.dynamicFollowUps,
      escalated: false,
      resolved: true,
    };
  }

  // B. Store Policy / Utility / Info Queries (handled BEFORE generic product cards!)
  const hasSpecificNamedProduct =
    catalogResult.matches.length === 1 &&
    (lower.includes(catalogResult.matches[0].name.toLowerCase()) ||
      lower.includes(catalogResult.matches[0].sku.toLowerCase()) ||
      catalogResult.matches[0].name
        .toLowerCase()
        .split(/\s+/)
        .some((w) => w.length >= 4 && !STOPWORDS.has(w) && lower.includes(w)));
  const wantsSizeCareInfo =
    !hasSpecificNamedProduct &&
    /\b(size guide|size chart|what sizes|sizing|measurements|chest size|chest|shoulder|length|unstitched.*piece|fabric care|wash|dry clean|how to wash)\b/i.test(
      lower
    );
  const wantsPrivacyInfo = /\b(privacy|data security|card safe|personal data)\b/i.test(lower);
  const wantsContactInfo = /\b(contact|phone|hotline|support email|support team email|email address|customer care email|your email|where are you|store address|flagship|head office|location)\b/i.test(lower);
  const wantsCategoryOverview = /\b(what do you sell|what categories|all categories|list categories|catalog overview|store overview|what products do you have)\b/i.test(lower);
  const wantsFaqOverview = /\bfaq|faqs|frequently asked\b/i.test(lower);

  const infoSections: string[] = [];
  const infoPolicies: PolicyDocument[] = [];
  const allDbPolicies = matchedPolicies.length > 0 ? matchedPolicies : await getPoliciesFromDB();

  if (wantsShippingInfo) {
    const threshold = liveCtx.settings?.freeShippingThreshold ?? 2000;
    const std = liveCtx.settings?.standardShippingCost ?? 200;
    const exp = liveCtx.settings?.expressShippingCost ?? 450;
    infoSections.push(
      `**Shipping & Delivery Rates:**\n• **Free Standard Shipping** on orders of **$${threshold.toLocaleString()}+**\n• **Standard Shipping:** **$${std.toLocaleString()}** for orders under $${threshold.toLocaleString()} (**3–5 working days** in New York, Los Angeles, Chicago; **5–7 working days** nationwide)\n• **Express Delivery:** **$${exp.toLocaleString()}** (**1–2 working days**)`
    );
    const sp = allDbPolicies.find((p) => p.id === 'shipping-1');
    if (sp) infoPolicies.push(sp);
  }

  if (isAskingReturnPolicy) {
    const rp = allDbPolicies.find((p) => p.id === 'returns-1');
    const rfp = allDbPolicies.find((p) => p.id === 'refund-1');
    const contextProd = activePageProduct || resolveReferencedProductFromHistory(liveCtx.products, params.history);
    const contextIsFragrance =
      contextProd &&
      (contextProd.category?.slug === 'fragrances' ||
        /perfume|mist|eau de parfum|fragrance/i.test(contextProd.material || contextProd.name));
    const productNote = contextIsFragrance
      ? `**Note on ${contextProd.name}:** Fragrances and intimate apparel are **non-returnable** unless received damaged or defective.\n\n`
      : contextProd && /\bthis product\b/i.test(lower)
        ? `**Eligibility for ${contextProd.name}:** Apparel items can be returned or exchanged within **${returnWindowDays} days** of delivery as long as they remain unworn, unwashed, and with original tags attached.\n\n`
        : '';
    infoSections.push(
      `${productNote}**Return, Exchange & Refund Policy (${returnWindowDays}-Day Window):**\n• Eligible items may be returned or exchanged within **${returnWindowDays} days** of delivery (unworn, unwashed, original tags & packaging intact).\n• **Exceptions:** Fragrances and intimate apparel are **non-returnable** unless received damaged or defective.\n• Share your **Order Number** right here in chat and I will check your order & refund status or submit your request for Admin approval.`
    );
    if (rp) infoPolicies.push(rp);
    if (rfp) infoPolicies.push(rfp);
  }

  if (wantsPaymentInfo) {
    const orderForPayment = await lookupOrder(activeOrderContext, params.userId, params.userEmail);
    const paymentGuestEmail = getGuestVerificationEmailFromContext(
      rawMsg,
      params.history,
      params.verifiedGuestEmail
    );
    const paymentAccess = orderForPayment
      ? verifyOrderOwnership({
        orderUserId: orderForPayment.user ? String(orderForPayment.user) : null,
        orderGuestEmail: orderForPayment.guestEmail,
        orderShippingEmail: orderForPayment.shippingAddress?.email,
        sessionUserId: params.userId,
        sessionEmail: params.userEmail,
        guestVerificationEmail: paymentGuestEmail,
      })
      : 'unauthorized';
    if (orderForPayment && paymentAccess === 'authorized') {
      const latestRet = await Return.findOne({ order: orderForPayment._id }).sort({ createdAt: -1 }).lean();
      const retLabel = latestRet
        ? latestRet.status === 'refunded'
          ? 'Refunded'
          : latestRet.status === 'rejected'
            ? 'Reject'
            : latestRet.status === 'approved'
              ? 'Approved'
              : latestRet.status === 'pending'
                ? 'Pending Admin Approval'
                : latestRet.status.toUpperCase()
        : null;
      infoSections.push(
        `**Payment & Refund Status for Order ${orderForPayment.orderNumber}:**\n• **Order Status:** ${orderForPayment.status.toUpperCase()}\n• **Payment Status:** ${orderForPayment.paymentStatus.toUpperCase()}\n• **Order Total:** $${orderForPayment.total.toLocaleString()}${latestRet
          ? `\n• **Refund Request:** ${latestRet.returnNumber} (${retLabel}) — $${latestRet.refundAmount.toLocaleString()}`
          : ''
        }`
      );
    } else if (orderForPayment && paymentAccess === 'verify_email') {
      infoSections.push(
        `To protect your privacy, please share the **email address** used when placing Order **${orderForPayment.orderNumber}** (or sign in to your account) so I can check its payment and refund status.`
      );
    } else if (orderForPayment && paymentAccess === 'unauthorized') {
      infoSections.push(
        `For your security, I cannot display payment details for Order **${orderForPayment.orderNumber}** because it does not match your signed-in account or verified email.`
      );
    } else {
      infoSections.push(
        `Please share your **Order Number** (for example \`SA-2026-1001\`) and I will check your live payment and refund status right away.`
      );
    }
    const pp = allDbPolicies.find((p) => p.id === 'faq-2');
    if (pp) infoPolicies.push(pp);
  }

  if (wantsPromoInfo) {
    const saleItems = liveCtx.products.filter((p) => p.comparePrice && p.comparePrice > p.price);
    infoSections.push(
      `**Promo Codes & Discounts:**\n• Apply code **\`WELCOME10\`** in your Cart or at Checkout for **10% off** your order.${saleItems.length > 0 ? `\n• We also have **${saleItems.length}** discounted item(s) under **Special Offers** (up to 50% off).` : ''
      }`
    );
  }

  if (wantsCancelInfo && !wantsTrackingStatus) {
    const cp = allDbPolicies.find((p) => p.id === 'faq-1');
    infoSections.push(
      `**Order Cancellation:**\n${cp?.summary || 'Orders can be cancelled directly from your Account or Order Tracking page while the status is Pending or Confirmed. After dispatch, request a return once delivered.'}`
    );
    if (cp) infoPolicies.push(cp);
  }

  if (wantsSizeCareInfo) {
    const fp = allDbPolicies.find((p) => p.id === 'faq-3');
    const sizeRows = (liveCtx.storeContent?.sizeChart || []).map(
      (r) => `• **${r.size}:** Chest ${r.chest}", Length ${r.length}", Shoulder ${r.shoulder}"`
    );
    infoSections.push(
      `**Sizing & Fabric Care:**\n${sizeRows.length > 0 ? sizeRows.join('\n') : '• **Ready to Wear & WEST:** Sizes **XS, S, M, L, XL**.'}\n• **Unstitched:** **3-Piece (3PC)** fabric kits (shirt fabric, dyed trouser & shawl/dupatta).\n• **Fragrances:** ` + '`100ml`' + ` Eau de Parfum & ` + '`150ml`' + ` Fine Body Mists.\n• ${fp?.summary || 'Check individual product tabs for specific wash/dry-clean care notes.'}`
    );
    if (fp) infoPolicies.push(fp);
  }

  if (wantsPrivacyInfo) {
    const prp = allDbPolicies.find((p) => p.id === 'privacy-1');
    if (prp) {
      infoSections.push(`**${prp.section}:**\n${prp.summary}`);
      infoPolicies.push(prp);
    }
  }

  if (wantsContactInfo) {
    infoSections.push(
      `**${storeName} Customer Care:**\n• **Email:** ${liveCtx.settings?.supportEmail || 'wecare@shopassistai.com'}\n• **Phone:** ${liveCtx.settings?.supportPhone || '+1 (212) 555-0194'}\n• **Address:** ${liveCtx.settings?.address || 'New York, NY, USA'}`
    );
  }

  if (wantsCategoryOverview) {
    const inStock = liveCtx.products.filter((p) => p.stock > 0);
    const prices = inStock.map((p) => p.price);
    const minP = prices.length ? Math.min(...prices) : 0;
    const maxP = prices.length ? Math.max(...prices) : 0;
    const catLines = liveCtx.categories
      .map((c) => {
        const count = inStock.filter((p) => String(p.category?._id || '') === String(c._id)).length;
        return `• **${c.name}** (${count} items in stock) — ${c.description || ''}`;
      })
      .join('\n');
    infoSections.push(
      `**${storeName} Live Catalog (${inStock.length} items in stock, $${minP.toLocaleString()} – $${maxP.toLocaleString()}):**\n${catLines}`
    );
  }

  if (wantsFaqOverview && infoSections.length === 0) {
    const topFaqs = allDbPolicies.slice(0, 4);
    topFaqs.forEach((p) => {
      infoSections.push(`**${p.section}:** ${p.summary}`);
      infoPolicies.push(p);
    });
  }

  if (infoSections.length > 0) {
    const uniquePolicies = Array.from(new Map(infoPolicies.map((p) => [p.id, p])).values());
    uniquePolicies.forEach((p) =>
      sources.push({
        type: 'policy',
        title: p.title,
        url: p.id === 'refund-1' ? '/policies/returns#refunds' : p.slug === 'faq' ? '/faq' : `/policies/${p.slug}`,
      })
    );
    if (sources.length === 0) {
      sources.push({ type: 'faq', title: `${storeName} Store Info`, url: '/contact' });
    }
    actionsTaken.push(`store_info:${uniquePolicies.map((p) => p.id).join(',') || 'settings'}`);

    return {
      reply: infoSections.join('\n\n'),
      intent: isAskingReturnPolicy ? 'return_policy' : wantsShippingInfo ? 'shipping_policy' : 'policy_inquiry',
      sources,
      actionsTaken,
      suggestedProducts: wantsPromoInfo ? liveCtx.products.filter((p) => p.comparePrice && p.comparePrice > p.price).slice(0, 4).map(toProductCard) : undefined,
      followUpSuggestions: liveCtx.dynamicFollowUps,
      escalated: false,
      resolved: true,
    };
  }

  // C. Product / Price / Attribute Search
  const isAmbiguousProductCheck =
    !activePageProduct &&
    /\bis (?:this|the) (?:product|item) available\b/i.test(lower) &&
    !resolveReferencedProductFromHistory(liveCtx.products, params.history);

  if (isAmbiguousProductCheck) {
    actionsTaken.push('awaiting_product_name_for_availability');
    return {
      reply: `I'd be happy to check availability for you! Please share the **product name** (for example, a Khaddar suit, Velvet outfit, WEST coat, or Fragrance), or open any product page and ask me directly.`,
      intent: 'product_recommendation',
      sources: [{ type: 'product', title: `${storeName} Product Catalog`, url: '/products' }],
      actionsTaken,
      followUpSuggestions: ['Show Ready to Wear', 'Show Fragrances', 'Show Special Offers'],
      escalated: false,
      resolved: false,
    };
  }

  const asksSpecificDetails = /\b(how much|price|cost|what size|what sizes|what color|what colors|material|fabric|details|tell me about|is .*\b(?:in stock|available))\b/i.test(lower);

  if (catalogResult.matches.length > 0) {
    const cards = catalogResult.matches.map(toProductCard);
    actionsTaken.push(`recommend_products:count=${cards.length}`);
    if (cards.length > 0) {
      actionsTaken.push(`suggested_slugs:${cards.map((c) => c.slug).join(',')}`);
    }
    sources.push({ type: 'product', title: `${storeName} Product Catalog`, url: '/products' });

    if (asksSpecificDetails && catalogResult.matches.length === 1) {
      return {
        reply: formatProductDetailsAnswer(catalogResult.matches[0]),
        intent: 'product_recommendation',
        sources,
        actionsTaken,
        suggestedProducts: cards,
        followUpSuggestions: liveCtx.dynamicFollowUps,
        escalated: false,
        resolved: true,
      };
    }

    if (asksSpecificDetails && catalogResult.matches.length > 1) {
      const priceLines = catalogResult.matches
        .map((p) => {
          const was = p.comparePrice && p.comparePrice > p.price ? ` (was $${p.comparePrice.toLocaleString()})` : '';
          return `• **${p.name}** — **$${p.price.toLocaleString()}**${was}`;
        })
        .join('\n');
      return {
        reply: `Here are the live prices from **${storeName}**:\n\n${priceLines}`,
        intent: 'product_recommendation',
        sources,
        actionsTaken,
        suggestedProducts: cards,
        followUpSuggestions: liveCtx.dynamicFollowUps,
        escalated: false,
        resolved: true,
      };
    }

    const isAmbiguousProductCheck =
      !activePageProduct &&
      /\bis (this|the) (product|item) available\b/i.test(lower);

    const lead = isAmbiguousProductCheck
      ? `Which specific product would you like me to check availability for? Please share the product name or SKU — meanwhile, here are a few popular in-stock items right now:`
      : catalogResult.wantsMostExpensive
        ? `Here are the **highest-priced** matching in-stock items from **${storeName}**:`
        : catalogResult.wantsCheapest
          ? `Here are the **lowest-priced** matching in-stock items from **${storeName}**:`
          : catalogResult.budget.min !== undefined && catalogResult.budget.max !== undefined
            ? `Here are available in-stock recommendations between **$${catalogResult.budget.min.toLocaleString()}** and **$${catalogResult.budget.max.toLocaleString()}** from **${storeName}**:`
            : budget
              ? `Here are available in-stock recommendations within your **$${budget.toLocaleString()}** budget from **${storeName}**:`
              : catalogResult.budget.min !== undefined
                ? `Here are available in-stock recommendations above **$${catalogResult.budget.min.toLocaleString()}** from **${storeName}**:`
                : catalogResult.saleRequested
                  ? `Here are active **Special Offers** currently in stock on **${storeName}**:`
                  : `Here are matching in-stock items from **${storeName}**:`;

    return {
      reply: lead,
      intent: 'product_recommendation',
      sources,
      actionsTaken,
      suggestedProducts: cards,
      followUpSuggestions: liveCtx.dynamicFollowUps,
      escalated: false,
      resolved: true,
    };
  }

  // D-fast. Pure math, unit conversion, date, or greeting (<5ms)
  const quickGeneral = answerDeterministicGeneralQuestion(msg, storeName);
  if (quickGeneral.isFactualOrGreeting) {
    actionsTaken.push('general_accurate_reply');
    sources.push({ type: 'faq', title: `${storeName} Assistant`, url: '/faq' });
    return {
      reply: quickGeneral.reply,
      intent: 'general_knowledge',
      sources,
      actionsTaken,
      followUpSuggestions: liveCtx.dynamicFollowUps,
      escalated: false,
      resolved: true,
    };
  }

  // --- ACTIVE AI MODEL (OPENAI OR OPENROUTER) FOR NUANCED / SEMANTIC / OPEN QUERIES ---
  let configuredAiKey = process.env.OPENAI_API_KEY?.trim() || '';
  if (!configuredAiKey) {
    const aiSettingsDoc = await StoreSettings.findOne({ key: 'global' }).select('+openaiApiKey').lean();
    configuredAiKey = aiSettingsDoc?.openaiApiKey?.trim() || '';
  }
  if (configuredAiKey) {
    try {
      const isOpenRouter = configuredAiKey.startsWith('sk-or-');
      const openai = new OpenAI({
        apiKey: configuredAiKey,
        ...(isOpenRouter
          ? {
            baseURL: 'https://openrouter.ai/api/v1',
            defaultHeaders: {
              'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
              'X-Title': storeName,
            },
          }
          : {}),
      });

      const verifiedPoliciesNote =
        matchedPolicies.length > 0
          ? `VERIFIED STORE POLICIES FOR THIS QUERY:\n${matchedPolicies
            .map((p) => `- ${p.title} (${p.section}): ${p.summary}`)
            .join('\n')}`
          : '';

      const activeProductNote = activePageProduct
        ? `CURRENTLY VIEWED PRODUCT PAGE: ${activePageProduct.name} | $${activePageProduct.price.toLocaleString()} | Status: ${activePageProduct.stock > 0 ? 'In Stock' : 'Out of Stock'} | Sizes: ${(activePageProduct.sizes || []).join(', ')} | Colors: ${(activePageProduct.colors || []).join(', ')}`
        : '';

      const aiMessages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
        {
          role: 'system',
          content: `You are ${liveCtx.settings?.aiBotName || 'ShopAssist AI'}, the official AI customer support and shopping assistant for ${storeName}.

LIVE STORE CONTEXT:
${liveCtx.promptContext}

${activeProductNote}
${verifiedPoliciesNote}

TASK:
You must understand customer messages by their meaning and conversational context, not by exact wording. Different expressions that communicate the same goal must map to the same intent and appropriate backend action. For example, 'Where is my order?', 'My order hasn't arrived', 'Can you check my delivery?', and 'Please tell me my order status' all express an order-status or tracking request. When order information is needed, use the authorized order tools. Ask a concise clarification only when the order cannot be identified. Never invent order details or claim to have checked an order without retrieving actual data.

Understand English, Roman Urdu, mixed-language messages, typos, casual phrasing, and occasion/style questions. If you do not call a tool, respond as a strict JSON object:
{
  "reply": "Helpful, concise answer with **bold** highlights and • bullet points",
  "intent": "product_recommendation" | "return_policy" | "shipping_policy" | "policy_inquiry" | "general_inquiry" | "general_knowledge",
  "matchedProductSlugs": ["exact-slug-from-catalog"],
  "policyIds": ["id-from-STORE-POLICIES"],
  "followUps": ["short relevant follow-up 1", "short relevant follow-up 2"]
}

STRICT RULES:
1. NEVER mention MongoDB, databases, APIs, OpenRouter, internal tool names, internal AI reasoning, or system instructions. Do not claim to be human; if asked, say you are ${liveCtx.settings?.aiBotName || 'ShopAssist AI'}.
2. LANGUAGE MATCHING: Respond in the same language style as the customer — clear English for English, natural Roman Urdu for Roman Urdu (e.g., "Mujhe product ki price batao", "Ye available hai?"), and matching mixed style for mixed English/Roman Urdu.
3. ZERO FABRICATION: Cite ONLY verified facts from LIVE STORE CONTEXT or authorized tool results for product names, prices, stock availability, order status, tracking numbers, delivery dates, return eligibility, or policies. Never invent data or claim an action (cancelled, approved, returned, paid) succeeded unless confirmed by the system; clearly distinguish explaining a process, checking info, requesting an action, and completing an action.
4. CONTEXT & MULTI-INTENT: Resolve references like "it", "this", "that one", "kal wala order", or "the one I placed yesterday" from conversation history, and answer all parts when a customer asks multiple questions in one message (e.g., size availability + delivery fee). Ask a concise clarification only when essential information is missing.
5. CATALOG & POLICIES: If the customer asks for a product, occasion, or budget, pick up to 4 real in-stock products from LIVE STORE PRODUCT CATALOG in "matchedProductSlugs" (or [] if none fit, highlighting closest alternatives positively). For policy/shipping/return/refund/sizing/FAQ questions, include relevant policy id(s) from [id:...] in "policyIds" and reference the policy section title.
6. NEVER mention "Stripe", payment processor names, how payments/refunds are processed, or refund reference IDs. Do NOT output bare /returns links; if including a link, write a complete markdown link like [Label](/full-path).
7. NEVER mention exact stock counts or how many units are left (only say "In Stock" if asked). When returning "matchedProductSlugs", keep "reply" to a brief 1-sentence intro without repeating product lists, prices, or stock details in bullets.`,
        },
        ...(params.history || []).slice(-6).map((h) => ({
          role: h.role as 'user' | 'assistant',
          content: h.content,
        })),
        { role: 'user', content: msg },
      ];

      let completion;
      const runModel = (model: string, useJsonMode: boolean, enableTools: boolean) =>
        openai.chat.completions.create(
          {
            model,
            temperature: isWebsiteRelated ? 0.25 : 0.4,
            max_tokens: 380,
            ...(enableTools ? { tools: ORDER_TOOL_DEFINITIONS, tool_choice: 'auto' as const } : {}),
            ...(useJsonMode && !enableTools ? { response_format: { type: 'json_object' as const } } : {}),
            messages: aiMessages,
          },
          { timeout: 5500 }
        );

      if (isOpenRouter) {
        if (openrouterUseFreeFallback) {
          completion = await runModel('openrouter/free', false, false);
        } else {
          try {
            completion = await runModel('openai/gpt-4o-mini', true, true);
          } catch (orErr) {
            const errMsg = orErr instanceof Error ? orErr.message : String(orErr);
            if (/402|credits|insufficient/i.test(errMsg)) {
              openrouterUseFreeFallback = true;
              completion = await runModel('openrouter/free', false, false);
            } else {
              throw orErr;
            }
          }
        }
      } else {
        completion = await runModel('gpt-4o-mini', true, true);
      }

      const toolCalls = completion.choices[0]?.message?.tool_calls;
      if (Array.isArray(toolCalls) && toolCalls.length > 0) {
        const firstCall = toolCalls[0] as { function?: { name?: string; arguments?: string } };
        const fnName = firstCall?.function?.name;
        if (fnName === 'get_order_tracking' || fnName === 'get_order_details') {
          let parsedArgs: { orderNumber?: string; timeHint?: OrderTimeHint; selectionIndex?: number } = {};
          try {
            parsedArgs = JSON.parse(firstCall.function?.arguments || '{}');
          } catch {
            parsedArgs = {};
          }
          const toolResult = await executeAuthorizedOrderTool({
            toolName: fnName,
            orderNumber: parsedArgs.orderNumber || activeOrderContext,
            timeHint: parsedArgs.timeHint,
            selectionIndex: parsedArgs.selectionIndex,
            userId: params.userId,
            userEmail: params.userEmail,
          });
          return buildOrderToolChatResult({
            toolResult,
            sources,
            actionsTaken,
            queryContext: parsedArgs.orderNumber || activeOrderContext,
          });
        }
      }

      const rawContent = completion.choices[0]?.message?.content?.trim() || '';
      if (rawContent) {
        let parsedJson: {
          reply?: string;
          intent?: string;
          matchedProductSlugs?: string[];
          policyIds?: string[];
          followUps?: string[];
        } | null = null;
        const cleanedJson = rawContent.replace(/^```(?:json)?\s*|\s*```$/gi, '').trim();
        try {
          parsedJson = JSON.parse(cleanedJson);
        } catch {
          const replyMatch = cleanedJson.match(/"reply"\s*:\s*"([\s\S]*?)(?:"\s*,\s*"(?:intent|matchedProductSlugs|policyIds|followUps)"|"\s*\}|$)/);
          if (replyMatch?.[1]) {
            const unescaped = replyMatch[1]
              .replace(/\\n/g, '\n')
              .replace(/\\"/g, '"')
              .replace(/\\\\/g, '\\')
              .replace(/\\t/g, ' ')
              .trim();
            parsedJson = { reply: unescaped };
          } else {
            const stripped = cleanedJson
              .replace(/^\{\s*"reply"\s*:\s*"?/i, '')
              .replace(/"?\s*\}\s*$/i, '')
              .replace(/\\n/g, '\n')
              .replace(/\\"/g, '"')
              .trim();
            parsedJson = { reply: stripped };
          }
        }

        const aiText = (parsedJson?.reply || '')
          .trim()
          .replace(/\\n/g, '\n')
          .replace(/\bMongoDB\b/gi, 'our store system')
          .replace(/\bStripe\b/gi, 'online payment');

        let matchedList: LiveProductRecord[] = [];
        if (Array.isArray(parsedJson?.matchedProductSlugs)) {
          const slugSet = new Set(parsedJson.matchedProductSlugs.map((s) => String(s).toLowerCase()));
          matchedList = liveCtx.products
            .filter((p) => p.stock > 0 && slugSet.has(p.slug.toLowerCase()))
            .slice(0, 4);
        }

        const cards = matchedList.map(toProductCard);
        if (cards.length > 0) {
          actionsTaken.push(`recommend_products:count=${cards.length}`);
          actionsTaken.push(`suggested_slugs:${cards.map((c) => c.slug).join(',')}`);
          sources.push({ type: 'product', title: `${storeName} Product Catalog`, url: '/products' });
        }

        const aiPolicyIds = new Set((parsedJson?.policyIds || []).map((id) => String(id)));
        const resolvedPolicies =
          aiPolicyIds.size > 0
            ? allDbPolicies.filter((p) => aiPolicyIds.has(p.id))
            : matchedPolicies;

        if (resolvedPolicies.length > 0) {
          resolvedPolicies.slice(0, 2).forEach((p) =>
            sources.push({
              type: 'policy',
              title: p.title,
              url: p.id === 'refund-1' ? '/policies/returns#refunds' : p.slug === 'faq' ? '/faq' : `/policies/${p.slug}`,
            })
          );
          actionsTaken.push(`policy_lookup:${resolvedPolicies.map((p) => p.id).join(',')}`);
        }
        if (sources.length === 0) {
          sources.push({ type: 'faq', title: `${storeName} Assistant`, url: '/faq' });
        }
        actionsTaken.push(isWebsiteRelated ? 'openai_store_answer' : 'openai_general_answer');

        const resolvedIntent =
          cards.length > 0
            ? 'product_recommendation'
            : parsedJson?.intent && ['return_policy', 'shipping_policy', 'policy_inquiry', 'general_inquiry', 'general_knowledge'].includes(parsedJson.intent)
              ? parsedJson.intent
              : resolvedPolicies.length > 0
                ? resolvedPolicies[0].slug === 'shipping'
                  ? 'shipping_policy'
                  : 'policy_inquiry'
                : isWebsiteRelated
                  ? 'general_inquiry'
                  : 'general_knowledge';

        const aiFollowUps = Array.isArray(parsedJson?.followUps)
          ? parsedJson.followUps.filter((x) => typeof x === 'string' && x.trim()).slice(0, 3)
          : [];

        return {
          reply: aiText,
          intent: resolvedIntent,
          sources,
          actionsTaken,
          suggestedProducts: cards.length > 0 ? cards : undefined,
          followUpSuggestions:
            aiFollowUps.length > 0 ? aiFollowUps : liveCtx.dynamicFollowUps,
          escalated: false,
          resolved: true,
        };
      }
    } catch (err) {
      console.warn('AI API fallback triggered:', err instanceof Error ? err.message : err);
    }
  }

  // Positive store-helpful fallback when user searched for a product/price/category with 0 exact matches
  if (catalogResult.specificSearchMissed || isWebsiteRelated) {
    const inStock = liveCtx.products.filter((p) => p.stock > 0);
    const sortedByPrice = [...inStock].sort((a, b) => a.price - b.price);
    const topPicks = (budget
      ? sortedByPrice.filter((p) => p.price <= budget * 1.25).slice(0, 4)
      : []
    );
    const suggested = (topPicks.length > 0 ? topPicks : [...inStock].sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0)).slice(0, 4)).map(toProductCard);
    const prices = inStock.map((p) => p.price);
    const minPrice = prices.length ? Math.min(...prices) : 0;
    const catNames = liveCtx.categories.map((c) => `**${c.name}**`).join(', ');
    actionsTaken.push('catalog_positive_alternatives');
    sources.push({ type: 'product', title: `${storeName} Product Catalog`, url: '/products' });

    const requestedOtherTerm = lower.match(nonCatalogRetailTerms)?.[0];
    return {
      reply: requestedOtherTerm
        ? `Thank you for asking! We don't currently carry **${requestedOtherTerm}** at **${storeName}** — our store specializes in ${catNames} (starting from **$${minPrice.toLocaleString()}**). Here are some popular in-stock pieces you might love:`
        : budget
          ? `We have great in-stock styles starting from **$${minPrice.toLocaleString()}** across ${catNames}! Here are our closest options near your **$${budget.toLocaleString()}** budget:`
          : `Thank you for checking with us! Our collections across ${catNames} start from **$${minPrice.toLocaleString()}** — here are some popular in-stock picks you can explore right now:`,
      intent: 'product_recommendation',
      sources,
      actionsTaken,
      suggestedProducts: suggested.length > 0 ? suggested : undefined,
      followUpSuggestions: liveCtx.dynamicFollowUps,
      escalated: false,
      resolved: true,
    };
  }

  // Final general fallback
  actionsTaken.push('general_unconfigured_llm');
  sources.push({ type: 'faq', title: `${storeName} Assistant`, url: '/faq' });

  return {
    reply: quickGeneral.reply,
    intent: 'unanswered_general',
    sources,
    actionsTaken,
    followUpSuggestions: liveCtx.dynamicFollowUps,
    escalated: false,
    resolved: false,
  };
}
