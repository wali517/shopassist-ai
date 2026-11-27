import mongoose, { Schema, Document, Model } from 'mongoose';

export type TicketStatus = 'open' | 'in_progress' | 'waiting_customer' | 'resolved' | 'closed';
export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface ITicket extends Document {
  _id: mongoose.Types.ObjectId;
  ticketNumber: string;
  user?: mongoose.Types.ObjectId;
  guestEmail?: string;
  guestName?: string;
  subject: string;
  category: string;
  status: TicketStatus;
  priority: TicketPriority;
  messages: {
    sender: 'user' | 'admin' | 'ai';
    content: string;
    timestamp: Date;
  }[];
  relatedOrder?: mongoose.Types.ObjectId;
  relatedReturn?: mongoose.Types.ObjectId;
  assignedTo?: mongoose.Types.ObjectId;
  resolvedAt?: Date;
  aiSessionId?: string;
  createdAt: Date;
  updatedAt: Date;
}

const TicketSchema = new Schema<ITicket>(
  {
    ticketNumber: { type: String, required: true, unique: true },
    user: { type: Schema.Types.ObjectId, ref: 'User' },
    guestEmail: { type: String },
    guestName: { type: String },
    subject: { type: String, required: true },
    category: {
      type: String,
      enum: ['order', 'return', 'payment', 'product', 'shipping', 'general'],
      default: 'general',
    },
    status: {
      type: String,
      enum: ['open', 'in_progress', 'waiting_customer', 'resolved', 'closed'],
      default: 'open',
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'urgent'],
      default: 'medium',
    },
    messages: [
      {
        sender: { type: String, enum: ['user', 'admin', 'ai'], required: true },
        content: { type: String, required: true },
        timestamp: { type: Date, default: Date.now },
      },
    ],
    relatedOrder: { type: Schema.Types.ObjectId, ref: 'Order' },
    relatedReturn: { type: Schema.Types.ObjectId, ref: 'Return' },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User' },
    resolvedAt: { type: Date },
    aiSessionId: { type: String },
  },
  { timestamps: true }
);

TicketSchema.index({ user: 1, createdAt: -1 });
TicketSchema.index({ status: 1 });

const Ticket: Model<ITicket> =
  mongoose.models.Ticket || mongoose.model<ITicket>('Ticket', TicketSchema);
export default Ticket;
