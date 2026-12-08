import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IPendingOrderDraft {
  stage: 'collecting_product' | 'collecting_variant' | 'collecting_details' | 'awaiting_confirmation';
  productId?: string;
  productSlug?: string;
  productName?: string;
  price?: number;
  image?: string;
  sku?: string;
  quantity?: number;
  size?: string;
  color?: string;
  name?: string;
  email?: string;
  phone?: string;
  street?: string;
  city?: string;
  province?: string;
  postalCode?: string;
  couponCode?: string;
  paymentMethod?: 'cod';
}

export interface IAISession extends Document {
  _id: mongoose.Types.ObjectId;
  sessionId: string;
  user?: mongoose.Types.ObjectId;
  guestEmail?: string;
  messages: {
    role: 'user' | 'assistant';
    content: string;
    timestamp: Date;
    actionsTaken?: string[];
    intent?: string;
    sources?: { type: string; title: string; url?: string }[];
  }[];
  primaryIntent: string;
  resolved: boolean;
  escalated: boolean;
  satisfactionRating?: number;
  relatedTicket?: mongoose.Types.ObjectId;
  orderNumberContext?: string;
  pendingOrder?: IPendingOrderDraft;
  createdAt: Date;
  updatedAt: Date;
}

const AISessionSchema = new Schema<IAISession>(
  {
    sessionId: { type: String, required: true, unique: true },
    user: { type: Schema.Types.ObjectId, ref: 'User' },
    guestEmail: { type: String },
    messages: [
      {
        role: { type: String, enum: ['user', 'assistant'], required: true },
        content: { type: String, default: '' },
        timestamp: { type: Date, default: Date.now },
        actionsTaken: [{ type: String }],
        intent: { type: String },
        sources: [{ type: { type: String }, title: String, url: String }],
      },
    ],
    primaryIntent: { type: String, default: 'general_inquiry' },
    resolved: { type: Boolean, default: false },
    escalated: { type: Boolean, default: false },
    satisfactionRating: { type: Number, min: 1, max: 5 },
    relatedTicket: { type: Schema.Types.ObjectId, ref: 'Ticket' },
    orderNumberContext: { type: String },
    pendingOrder: { type: Schema.Types.Mixed, default: undefined },
  },
  { timestamps: true }
);

AISessionSchema.index({ updatedAt: -1 });
AISessionSchema.index({ user: 1, updatedAt: -1 });

const AISession: Model<IAISession> =
  mongoose.models.AISession || mongoose.model<IAISession>('AISession', AISessionSchema);
export default AISession;
