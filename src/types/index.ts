// ============================================================
// ShopAssist AI — Complete TypeScript Types
// ============================================================

import { Types } from "mongoose";

// ============================================================
// UTILITY TYPES
// ============================================================

export type ObjectId = Types.ObjectId | string;

export type Timestamps = {
  createdAt: Date;
  updatedAt: Date;
};

export type PaginationMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
};

export type PaginatedResponse<T> = {
  data: T[];
  meta: PaginationMeta;
};

export type ApiResponse<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
};

export type SortOrder = "asc" | "desc";

// ============================================================
// ADDRESS
// ============================================================

export type Address = {
  _id?: ObjectId;
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault?: boolean;
  label?: "home" | "work" | "other";
};

// ============================================================
// USER
// ============================================================

export type UserRole = "customer" | "admin" | "moderator";

export type User = {
  _id: ObjectId;
  name: string;
  email: string;
  password?: string; // Excluded from client-side responses
  phone?: string;
  avatar?: string;
  addresses: Address[];
  role: UserRole;
  isActive: boolean;
  isEmailVerified: boolean;
  loyaltyPoints: number;
  wishlist: ObjectId[];
  lastLoginAt?: Date;
  passwordResetToken?: string;
  passwordResetExpires?: Date;
  emailVerificationToken?: string;
} & Timestamps;

export type UserPublic = Omit<User, "password" | "passwordResetToken" | "passwordResetExpires" | "emailVerificationToken">;

export type UserSession = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
  loyaltyPoints: number;
};

// ============================================================
// CATEGORY
// ============================================================

export type Category = {
  _id: ObjectId;
  name: string;
  slug: string;
  description?: string;
  image?: string;
  parent?: ObjectId | Category | null;
  isActive: boolean;
  sortOrder: number;
  productCount?: number;
  children?: Category[];
  seoTitle?: string;
  seoDescription?: string;
} & Timestamps;

// ============================================================
// PRODUCT
// ============================================================

export type ProductSize = {
  size: string; // XS, S, M, L, XL, XXL, or numeric
  stock: number;
  sku?: string;
};

export type ProductColor = {
  name: string;
  hex: string;
  images?: string[];
};

export type ProductDimensions = {
  length?: number;
  width?: number;
  height?: number;
  unit: "cm" | "in";
};

export type ReviewSummary = {
  average: number;
  count: number;
  distribution: {
    1: number;
    2: number;
    3: number;
    4: number;
    5: number;
  };
};

export type Product = {
  _id: ObjectId;
  name: string;
  slug: string;
  description: string;
  shortDescription?: string;
  category: ObjectId | Category;
  subcategory?: ObjectId | Category;
  images: string[];
  price: number;
  comparePrice?: number; // Original price before discount
  sku: string;
  stock: number; // Total stock across all sizes/colors
  sizes: ProductSize[];
  colors: ProductColor[];
  tags: string[];
  isFeatured: boolean;
  isActive: boolean;
  isNewArrival: boolean;
  isBestSeller: boolean;
  isOnSale: boolean;
  rating: number;
  reviewCount: number;
  reviewSummary?: ReviewSummary;
  material?: string;
  careInstructions?: string[];
  weight?: number; // in grams
  dimensions?: ProductDimensions;
  brand?: string;
  origin?: string;
  seoTitle?: string;
  seoDescription?: string;
  relatedProducts?: ObjectId[];
  viewCount: number;
  soldCount: number;
} & Timestamps;

export type ProductCard = Pick<
  Product,
  | "_id"
  | "name"
  | "slug"
  | "images"
  | "price"
  | "comparePrice"
  | "rating"
  | "reviewCount"
  | "isNewArrival"
  | "isBestSeller"
  | "isOnSale"
  | "sizes"
  | "colors"
  | "stock"
  | "category"
>;

// ============================================================
// REVIEW
// ============================================================

export type Review = {
  _id: ObjectId;
  product: ObjectId | Product;
  user: ObjectId | User;
  userName: string;
  userAvatar?: string;
  rating: number;
  title?: string;
  body: string;
  images?: string[];
  isVerifiedPurchase: boolean;
  isApproved: boolean;
  helpfulCount: number;
  reportCount: number;
  reply?: {
    body: string;
    repliedAt: Date;
    repliedBy: ObjectId;
  };
} & Timestamps;

// ============================================================
// CART
// ============================================================

export type CartItem = {
  _id?: ObjectId;
  product: ObjectId | Product;
  productId: string;
  name: string;
  image: string;
  slug: string;
  size: string;
  color?: string;
  colorHex?: string;
  price: number;
  comparePrice?: number;
  quantity: number;
  sku?: string;
  maxQuantity?: number; // based on current stock
};

export type Cart = {
  _id: ObjectId;
  user?: ObjectId | User;
  sessionId?: string;
  items: CartItem[];
  couponCode?: string;
  discount?: number;
  expiresAt?: Date;
} & Timestamps;

// ============================================================
// ORDER
// ============================================================

export type PaymentStatus = "pending" | "paid" | "failed" | "refunded" | "partially_refunded";

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "processing"
  | "shipped"
  | "out_for_delivery"
  | "delivered"
  | "cancelled"
  | "return_requested"
  | "returned";

export type PaymentMethod = "stripe" | "cod" | "bank_transfer" | "wallet";

export type OrderItem = {
  _id?: ObjectId;
  product: ObjectId | Product;
  name: string;
  image: string;
  slug: string;
  sku: string;
  size: string;
  color?: string;
  colorHex?: string;
  price: number;
  comparePrice?: number;
  quantity: number;
  subtotal: number;
  returnRequested?: boolean;
  returnStatus?: ReturnStatus;
};

export type OrderTimeline = {
  status: OrderStatus;
  message: string;
  timestamp: Date;
  updatedBy?: ObjectId;
  note?: string;
};

export type Order = {
  _id: ObjectId;
  orderNumber: string;
  user?: ObjectId | User;
  guestEmail?: string;
  guestName?: string;
  items: OrderItem[];
  shippingAddress: Address;
  billingAddress?: Address;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  trackingNumber?: string;
  trackingUrl?: string;
  carrier?: string;
  stripePaymentIntentId?: string;
  stripeSessionId?: string;
  stripeChargeId?: string;
  subtotal: number;
  shippingCost: number;
  tax: number;
  discount: number;
  couponCode?: string;
  total: number;
  notes?: string;
  timeline: OrderTimeline[];
  estimatedDelivery?: Date;
  deliveredAt?: Date;
  cancelledAt?: Date;
  cancellationReason?: string;
  refundedAt?: Date;
  refundAmount?: number;
  invoiceUrl?: string;
  isGift?: boolean;
  giftMessage?: string;
} & Timestamps;

// ============================================================
// RETURN
// ============================================================

export type ReturnStatus =
  | "requested"
  | "approved"
  | "rejected"
  | "shipped"
  | "received"
  | "processed"
  | "completed";

export type ReturnReason =
  | "wrong_size"
  | "wrong_item"
  | "defective"
  | "not_as_described"
  | "changed_mind"
  | "damaged_in_transit"
  | "other";

export type ReturnItem = {
  orderItem: ObjectId;
  product: ObjectId | Product;
  name: string;
  image: string;
  size: string;
  color?: string;
  price: number;
  quantity: number;
  reason: ReturnReason;
  condition: "unopened" | "tried_on" | "used";
};

export type ReturnTimeline = {
  status: ReturnStatus;
  message: string;
  timestamp: Date;
  updatedBy?: ObjectId;
};

export type Return = {
  _id: ObjectId;
  returnNumber: string;
  order: ObjectId | Order;
  user: ObjectId | User;
  items: ReturnItem[];
  reason: ReturnReason;
  description?: string;
  images?: string[];
  status: ReturnStatus;
  refundAmount?: number;
  refundStatus?: "pending" | "initiated" | "completed" | "failed";
  refundMethod?: PaymentMethod;
  trackingNumber?: string;
  trackingUrl?: string;
  notes?: string;
  timeline: ReturnTimeline[];
  adminNotes?: string;
  processedAt?: Date;
  processedBy?: ObjectId;
} & Timestamps;

// ============================================================
// CHAT / AI
// ============================================================

export type ChatRole = "user" | "assistant" | "system";

export type ChatSource = {
  type: "order" | "product" | "policy" | "faq" | "return";
  id?: string;
  title: string;
  url?: string;
};

export type ChatMessage = {
  _id?: ObjectId;
  role: ChatRole;
  content: string;
  timestamp: Date;
  sources?: ChatSource[];
  isStreaming?: boolean;
  tokens?: number;
};

export type ChatContext = {
  orderId?: string;
  orderNumber?: string;
  productId?: string;
  returnId?: string;
  userId?: string;
};

export type ChatSession = {
  _id: ObjectId;
  sessionId: string;
  user?: ObjectId | User;
  guestEmail?: string;
  messages: ChatMessage[];
  orderContext?: ChatContext;
  resolved: boolean;
  escalated: boolean;
  escalatedAt?: Date;
  ticketId?: ObjectId;
  rating?: number;
  feedback?: string;
  totalTokens?: number;
  model?: string;
} & Timestamps;

// ============================================================
// SUPPORT TICKET
// ============================================================

export type TicketStatus = "open" | "inProgress" | "waitingOnCustomer" | "resolved" | "closed";
export type TicketPriority = "low" | "medium" | "high" | "urgent";
export type TicketCategory =
  | "order_issue"
  | "return_refund"
  | "product_inquiry"
  | "payment"
  | "account"
  | "shipping"
  | "other";

export type TicketMessage = {
  _id?: ObjectId;
  sender: ObjectId | User;
  senderName: string;
  senderRole: "customer" | "agent" | "admin";
  content: string;
  attachments?: string[];
  isInternal?: boolean; // Internal note not visible to customer
  timestamp: Date;
};

export type SupportTicket = {
  _id: ObjectId;
  ticketNumber: string;
  user?: ObjectId | User;
  email: string;
  name: string;
  subject: string;
  description: string;
  category: TicketCategory;
  status: TicketStatus;
  priority: TicketPriority;
  assignedTo?: ObjectId | User;
  messages: TicketMessage[];
  chatSessionId?: ObjectId;
  orderId?: ObjectId;
  tags?: string[];
  resolvedAt?: Date;
  closedAt?: Date;
  firstResponseAt?: Date;
  satisfaction?: number; // 1-5
  satisfactionComment?: string;
} & Timestamps;

// ============================================================
// AI RESPONSE
// ============================================================

export type AIIntent =
  | "order_tracking"
  | "return_request"
  | "refund_status"
  | "product_recommendation"
  | "size_guide"
  | "shipping_policy"
  | "return_policy"
  | "payment_query"
  | "general_inquiry"
  | "complaint"
  | "escalation"
  | "greeting"
  | "farewell";

export type AIResponse = {
  content: string;
  intent: AIIntent;
  confidence: number;
  sources?: ChatSource[];
  actions?: AIAction[];
  shouldEscalate: boolean;
  escalationReason?: string;
  suggestedProducts?: ProductCard[];
  orderData?: Partial<Order>;
  returnData?: Partial<Return>;
  followUpQuestions?: string[];
  tokens: {
    prompt: number;
    completion: number;
    total: number;
  };
};

export type AIAction = {
  type:
    | "view_order"
    | "start_return"
    | "track_shipment"
    | "view_product"
    | "contact_support"
    | "view_policy"
    | "apply_coupon";
  label: string;
  url?: string;
  data?: Record<string, unknown>;
};

// ============================================================
// ADMIN DASHBOARD STATS
// ============================================================

export type RevenueData = {
  date: string;
  revenue: number;
  orders: number;
  averageOrderValue: number;
};

export type TopProduct = {
  product: ProductCard;
  soldCount: number;
  revenue: number;
  viewCount: number;
  conversionRate: number;
};

export type TopCategory = {
  category: Category;
  soldCount: number;
  revenue: number;
  productCount: number;
};

export type OrderStatusBreakdown = {
  status: OrderStatus;
  count: number;
  percentage: number;
};

export type CustomerStats = {
  total: number;
  newThisPeriod: number;
  returning: number;
  averageLTV: number;
  topCustomers: Array<{
    user: UserPublic;
    totalOrders: number;
    totalSpent: number;
  }>;
};

export type AdminDashboardStats = {
  revenue: {
    today: number;
    thisWeek: number;
    thisMonth: number;
    thisYear: number;
    growth: {
      daily: number; // percentage
      weekly: number;
      monthly: number;
      yearly: number;
    };
    chart: RevenueData[];
  };
  orders: {
    total: number;
    today: number;
    thisWeek: number;
    thisMonth: number;
    pending: number;
    processing: number;
    shipped: number;
    delivered: number;
    cancelled: number;
    statusBreakdown: OrderStatusBreakdown[];
    growth: number; // percentage vs last period
  };
  products: {
    total: number;
    active: number;
    outOfStock: number;
    lowStock: number;
    topProducts: TopProduct[];
    topCategories: TopCategory[];
  };
  customers: CustomerStats;
  returns: {
    total: number;
    thisMonth: number;
    pending: number;
    returnRate: number; // percentage
    refundedAmount: number;
  };
  support: {
    openTickets: number;
    resolvedToday: number;
    averageResolutionTime: number; // in hours
    customerSatisfaction: number; // 1-5
    escalatedChats: number;
  };
  inventory: {
    totalValue: number;
    lowStockAlerts: Array<{
      product: ProductCard;
      stock: number;
      threshold: number;
    }>;
  };
};

// ============================================================
// COUPON / DISCOUNT
// ============================================================

export type DiscountType = "percentage" | "fixed" | "free_shipping" | "buy_x_get_y";

export type Coupon = {
  _id: ObjectId;
  code: string;
  description?: string;
  discountType: DiscountType;
  discountValue: number;
  minimumOrderAmount?: number;
  maximumDiscountAmount?: number;
  usageLimit?: number;
  usedCount: number;
  perUserLimit?: number;
  applicableProducts?: ObjectId[];
  applicableCategories?: ObjectId[];
  excludedProducts?: ObjectId[];
  isActive: boolean;
  startsAt?: Date;
  expiresAt?: Date;
  createdBy: ObjectId;
} & Timestamps;

// ============================================================
// NEWSLETTER
// ============================================================

export type NewsletterSubscriber = {
  _id: ObjectId;
  email: string;
  name?: string;
  isActive: boolean;
  source?: string;
  subscribedAt: Date;
  unsubscribedAt?: Date;
  tags?: string[];
};

// ============================================================
// FILTERS & SEARCH
// ============================================================

export type ProductFilters = {
  category?: string;
  subcategory?: string;
  minPrice?: number;
  maxPrice?: number;
  sizes?: string[];
  colors?: string[];
  tags?: string[];
  isFeatured?: boolean;
  isNewArrival?: boolean;
  isBestSeller?: boolean;
  isOnSale?: boolean;
  inStock?: boolean;
  rating?: number;
  search?: string;
  sortBy?: "price_asc" | "price_desc" | "newest" | "oldest" | "rating" | "popular" | "featured";
  page?: number;
  limit?: number;
};

export type SearchResult = {
  products: ProductCard[];
  categories: Category[];
  total: number;
  query: string;
  suggestions?: string[];
};

// ============================================================
// NOTIFICATION
// ============================================================

export type NotificationType =
  | "order_confirmed"
  | "order_shipped"
  | "order_delivered"
  | "order_cancelled"
  | "return_approved"
  | "return_rejected"
  | "refund_initiated"
  | "ticket_replied"
  | "promotion"
  | "back_in_stock";

export type Notification = {
  _id: ObjectId;
  user: ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  data?: Record<string, unknown>;
  isRead: boolean;
  readAt?: Date;
  actionUrl?: string;
} & Timestamps;

// ============================================================
// NEXT.JS / SESSION TYPES
// ============================================================

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      name: string;
      email: string;
      role: UserRole;
      avatar?: string;
      loyaltyPoints?: number;
    };
  }

  interface User {
    id?: string;
    name?: string | null;
    email?: string | null;
    role?: UserRole;
    avatar?: string;
    loyaltyPoints?: number;
  }
}
