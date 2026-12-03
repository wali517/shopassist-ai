import type OpenAI from 'openai';

export type OrderTimeHint = 'yesterday' | 'today' | 'latest' | 'recent';

export const ORDER_TOOL_DEFINITIONS: OpenAI.Chat.Completions.ChatCompletionTool[] = [
  {
    type: 'function',
    function: {
      name: 'get_order_details',
      description:
        'Retrieve full details of an authorized customer order (items, total, payment status, shipping address, order status). Use when the customer asks for details of their order or recent purchase.',
      parameters: {
        type: 'object',
        properties: {
          orderNumber: {
            type: 'string',
            description: 'The order number such as SA-2026-1001 if provided.',
          },
          timeHint: {
            type: 'string',
            enum: ['yesterday', 'today', 'latest', 'recent'],
            description: 'Relative time reference like yesterday, today, or recent/latest.',
          },
          selectionIndex: {
            type: 'number',
            description: '1-based index if the user picked an order from a list (e.g. first=1, second=2).',
          },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_order_tracking',
      description:
        'Retrieve live delivery status, carrier, tracking number, estimated delivery date, and delay info for an authorized customer order. Use whenever the customer asks where their order/package/parcel is, why it has not arrived, when it will arrive, or asks to check order/delivery status.',
      parameters: {
        type: 'object',
        properties: {
          orderNumber: {
            type: 'string',
            description: 'The order number such as SA-2026-1001 if provided.',
          },
          timeHint: {
            type: 'string',
            enum: ['yesterday', 'today', 'latest', 'recent'],
            description: 'Relative time reference like yesterday, today, or recent/latest.',
          },
          selectionIndex: {
            type: 'number',
            description: '1-based index if the user picked an order from a list (e.g. first=1, second=2).',
          },
        },
      },
    },
  },
];

export function extractOrderTimeAndSelectionHints(text: string): {
  timeHint?: OrderTimeHint;
  selectionIndex?: number;
} {
  const lower = text.toLowerCase();
  let timeHint: OrderTimeHint | undefined;
  if (/\b(yesterday|kal)\b/i.test(lower)) timeHint = 'yesterday';
  else if (/\b(today|aaj)\b/i.test(lower)) timeHint = 'today';
  else if (/\b(latest|last|newest|most recent|aakhri)\b/i.test(lower)) timeHint = 'latest';
  else if (/\brecent\b/i.test(lower)) timeHint = 'recent';

  let selectionIndex: number | undefined;
  if (/\b(first|1st|pehla|pehli)\b/i.test(lower)) selectionIndex = 1;
  else if (/\b(second|2nd|doosra|doosri)\b/i.test(lower)) selectionIndex = 2;
  else if (/\b(third|3rd|teesra|teesri)\b/i.test(lower)) selectionIndex = 3;

  return { timeHint, selectionIndex };
}

export function isOrderStatusOrTrackingIntent(
  message: string,
  context?: {
    hasTrackingFollowUpContext?: boolean;
    hasOrderContext?: boolean;
    detectedOrderNumber?: string | null;
    isBareOrderCode?: boolean;
  }
): boolean {
  const lower = message.trim().toLowerCase();
  if (!lower) return false;

  // Exclude policy/how-to/return/cancel/address/direct-order queries unless explicitly asking tracking/status
  if (/\bhow (?:can|do|to) i track\b/i.test(lower) && !context?.detectedOrderNumber) return false;
  if (/\b(shipping policy|return policy|refund policy|cancel(?:lation)? policy|exchange policy)\b/i.test(lower)) {
    return false;
  }
  if (/\b(place (?:an? )?order|i want to (?:order|buy|purchase)|i'd like to (?:order|buy|purchase))\b/i.test(lower)) {
    return false;
  }

  // Contextual follow-up (e.g. AI asked "Which order would you like me to look up?" -> "The one I placed yesterday.")
  if (context?.hasTrackingFollowUpContext) {
    if (
      /\b(yesterday|today|recent|latest|last|first|second|third|placed|ordered|that one|this one|check it|kal|aaj|pehla|aakhri)\b/i.test(
        lower
      )
    ) {
      return true;
    }
  }

  if (/\bcheck it\b/i.test(lower) && Boolean(context?.hasOrderContext)) {
    return true;
  }

  // Subject: order / parcel / package / shipment / delivery / purchase
  const hasOrderSubject =
    /\b(orders?|parcels?|packages?|shipments?|deliver(?:y|ies)|couriers?|purchases?|items?\s+(?:i|we)\s+(?:ordered|bought|purchased)|things?\s+(?:i|we)\s+ordered)\b/i.test(
      lower
    );

  // Semantic goal: status, arrival, location, delay, waiting, checking
  const hasStatusOrArrivalMeaning =
    /\b(status|state|updates?|progress|where|when|arrive|arrived|arriving|receive|received|receving|deliver(?:ed|y)?|reach(?:ed)?|on\s+(?:the|its)\s+way|in\s+transit|shipped|dispatched|track(?:ing)?|check|look\s*up|lookup|find|waiting|still|not\s+yet|hasn'?t|haven'?t|has\s+not|have\s+not|didn'?t|did\s+not|delay(?:ed)?|late|pending|happening|going\s+on|eta|expected|tell\s+me|see\s+when|kahan|kidhar|kab|abhi\s+tak|nahi\s+(?:aya|aaya|mila|mili|pohancha|pohncha)|ayega|aayega|check\s+kar|bata\s+dein|batayein|mili|mila)\b/i.test(
      lower
    );

  if (hasOrderSubject && hasStatusOrArrivalMeaning) {
    return true;
  }

  // Explicit payment / refund status checks
  if (
    /\b(payment status|refund status|is my refund|has my refund|check (?:my )?(?:payment|refund)|was (?:my|the) payment)\b/i.test(
      lower
    )
  ) {
    return true;
  }

  return false;
}

export function selectOrderToolName(message: string): 'get_order_details' | 'get_order_tracking' {
  const lower = message.toLowerCase();
  if (/\b(order details|items in my order|what did i order|what was in my order)\b/i.test(lower)) {
    return 'get_order_details';
  }
  return 'get_order_tracking';
}

export function resolveAiModelConfig(
  apiKey: string,
  envModel?: string
): {
  isOpenRouter: boolean;
  model: string;
  baseURL?: string;
} {
  const isOpenRouter = apiKey.startsWith('sk-or-');
  const trimmedModel = envModel?.trim();
  const model = trimmedModel
    ? isOpenRouter && !trimmedModel.includes('/')
      ? `openai/${trimmedModel}`
      : trimmedModel
    : isOpenRouter
      ? 'openai/gpt-4o-mini'
      : 'gpt-4o-mini';

  return {
    isOpenRouter,
    model,
    ...(isOpenRouter ? { baseURL: 'https://openrouter.ai/api/v1' } : {}),
  };
}

export function isOrderOwnedByCustomer(
  order: {
    user?: unknown;
    guestEmail?: string | null;
    shippingAddress?: { email?: string | null } | null;
  },
  userId?: string,
  verifiedEmail?: string
): boolean {
  if (!userId && !verifiedEmail) {
    return false;
  }

  const normalizedEmail = verifiedEmail?.trim().toLowerCase();
  const orderUserId = order.user ? String(order.user) : undefined;
  const orderGuestEmail = order.guestEmail?.trim().toLowerCase();
  const orderShipEmail = order.shippingAddress?.email?.trim().toLowerCase();

  if (userId && orderUserId && orderUserId === userId) {
    return true;
  }
  if (normalizedEmail && (orderGuestEmail === normalizedEmail || orderShipEmail === normalizedEmail)) {
    // If order belongs to a different signed-in userId, deny unless no userId conflict
    if (userId && orderUserId && orderUserId !== userId) {
      return false;
    }
    return true;
  }

  return false;
}
