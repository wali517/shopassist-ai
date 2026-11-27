import mongoose, { Schema, Document, Model } from 'mongoose';

export type ReturnStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'processing'
  | 'completed'
  | 'refunded';

export interface IReturn extends Document {
  _id: mongoose.Types.ObjectId;
  returnNumber: string;
  order: mongoose.Types.ObjectId;
  orderNumber: string;
  user?: mongoose.Types.ObjectId;
  customerEmail?: string;
  customerName?: string;
  items: {
    product: mongoose.Types.ObjectId;
    name: string;
    quantity: number;
    price: number;
    reason: string;
    condition: string;
  }[];
  reason: string;
  description?: string;
  status: ReturnStatus;
  refundAmount: number;
  refundStatus: 'pending' | 'initiated' | 'completed' | 'failed';
  refundReference?: string;
  refundMethod: string;
  initiatedByAI: boolean;
  adminNote?: string;
  statusHistory: { status: ReturnStatus; timestamp: Date; note?: string }[];
  createdAt: Date;
  updatedAt: Date;
}

const ReturnItemSchema = new Schema({
  product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
  name: { type: String, required: true },
  quantity: { type: Number, required: true, min: 1 },
  price: { type: Number, required: true },
  reason: { type: String, required: true },
  condition: {
    type: String,
    enum: ['unopened', 'opened', 'damaged'],
    default: 'unopened',
  },
});

const ReturnSchema = new Schema<IReturn>(
  {
    returnNumber: { type: String, required: true, unique: true },
    order: { type: Schema.Types.ObjectId, ref: 'Order', required: true },
    orderNumber: { type: String, required: true },
    user: { type: Schema.Types.ObjectId, ref: 'User' },
    customerEmail: { type: String },
    customerName: { type: String },
    items: [ReturnItemSchema],
    reason: { type: String, required: true },
    description: { type: String },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'processing', 'completed', 'refunded'],
      default: 'pending',
    },
    refundAmount: { type: Number, default: 0 },
    refundStatus: {
      type: String,
      enum: ['pending', 'initiated', 'completed', 'failed'],
      default: 'pending',
    },
    refundReference: { type: String },
    refundMethod: { type: String, default: 'original_payment' },
    initiatedByAI: { type: Boolean, default: false },
    adminNote: { type: String },
    statusHistory: [
      {
        status: { type: String, required: true },
        timestamp: { type: Date, default: Date.now },
        note: { type: String },
      },
    ],
  },
  { timestamps: true }
);

ReturnSchema.index({ user: 1, createdAt: -1 });
ReturnSchema.index({ order: 1 });

const Return: Model<IReturn> =
  mongoose.models.Return || mongoose.model<IReturn>('Return', ReturnSchema);
export default Return;
