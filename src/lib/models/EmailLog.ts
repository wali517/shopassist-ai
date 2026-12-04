import mongoose, { Schema, Document, Model } from 'mongoose';

export type EmailDeliveryStatus =
  | 'queued'
  | 'sending'
  | 'sent'
  | 'delivered'
  | 'retry_scheduled'
  | 'failed'
  | 'bounced'
  | 'complained'
  | 'simulated';

export type EmailErrorClassification = 'temporary' | 'permanent' | 'configuration';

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
  idempotencyKey?: string;
  status: EmailDeliveryStatus;
  attemptCount: number;
  maxAttempts: number;
  lastAttemptAt?: Date;
  nextRetryAt?: Date;
  providerMessageId?: string;
  providerResponse?: string;
  errorClassification?: EmailErrorClassification;
  htmlPreview: string;
  textPreview?: string;
  error?: string;
  createdAt: Date;
  updatedAt: Date;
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
    idempotencyKey: { type: String, index: true, sparse: true },
    status: {
      type: String,
      enum: [
        'queued',
        'sending',
        'sent',
        'delivered',
        'retry_scheduled',
        'failed',
        'bounced',
        'complained',
        'simulated',
      ],
      default: 'simulated',
    },
    attemptCount: { type: Number, default: 1 },
    maxAttempts: { type: Number, default: 5 },
    lastAttemptAt: { type: Date },
    nextRetryAt: { type: Date, index: true },
    providerMessageId: { type: String },
    providerResponse: { type: String },
    errorClassification: {
      type: String,
      enum: ['temporary', 'permanent', 'configuration'],
    },
    htmlPreview: { type: String, required: true },
    textPreview: { type: String },
    error: { type: String },
  },
  { timestamps: true }
);

EmailLogSchema.index({ status: 1, nextRetryAt: 1 });

const EmailLog: Model<IEmailLog> =
  mongoose.models.EmailLog || mongoose.model<IEmailLog>('EmailLog', EmailLogSchema);
export default EmailLog;
