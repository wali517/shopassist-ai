import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IEmailLog extends Document {
  to: string;
  subject: string;
  type:
    | 'order_confirmation'
    | 'order_tracking'
    | 'order_delivered'
    | 'order_cancelled'
    | 'return_requested'
    | 'refund_initiated'
    | 'ticket_created'
    | 'ticket_reply'
    | 'ticket_update'
    | 'welcome'
    | 'newsletter'
    | 'security_alert'
    | 'payment_failed'
    | 'custom';
  orderNumber?: string;
  referenceNumber?: string;
  status: 'sent' | 'simulated' | 'failed';
  htmlPreview: string;
  error?: string;
  createdAt: Date;
}

const EmailLogSchema = new Schema<IEmailLog>(
  {
    to: { type: String, required: true },
    subject: { type: String, required: true },
    type: {
      type: String,
      enum: [
        'order_confirmation',
        'order_tracking',
        'order_delivered',
        'order_cancelled',
        'return_requested',
        'refund_initiated',
        'ticket_created',
        'ticket_reply',
        'ticket_update',
        'welcome',
        'newsletter',
        'security_alert',
        'payment_failed',
        'custom',
      ],
      required: true,
    },
    orderNumber: { type: String },
    referenceNumber: { type: String },
    status: { type: String, enum: ['sent', 'simulated', 'failed'], default: 'simulated' },
    htmlPreview: { type: String, required: true },
    error: { type: String },
  },
  { timestamps: true }
);

const EmailLog: Model<IEmailLog> =
  mongoose.models.EmailLog || mongoose.model<IEmailLog>('EmailLog', EmailLogSchema);
export default EmailLog;
