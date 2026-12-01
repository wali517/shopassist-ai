import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IStoreSettings extends Document {
  key: string;
  storeName: string;
  storeDescription: string;
  supportEmail: string;
  supportPhone: string;
  address: string;
  currency: string;
  freeShippingThreshold: number;
  standardShippingCost: number;
  expressShippingCost: number;
  returnWindowDays: number;
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  smtpPass: string;
  smtpFrom: string;
  stripeEnabled: boolean;
  stripePublishableKey: string;
  stripeSecretKey?: string;
  openaiApiKey?: string;
  codEnabled: boolean;
  aiEnabled: boolean;
  aiBotName: string;
  aiEscalationKeywords: string[];
  updatedAt: Date;
}

const StoreSettingsSchema = new Schema<IStoreSettings>(
  {
    key: { type: String, default: 'global', unique: true },
    storeName: { type: String, default: 'ShopAssist AI' },
    storeDescription: {
      type: String,
      default: 'Contemporary South Asian fashion, unstitched luxury, pret, western wear, fragrances & lifestyle.',
    },
    supportEmail: { type: String, default: 'wecare@shopassistai.com' },
    supportPhone: { type: String, default: '+92 (0)42 111-738-245' },
    address: {
      type: String,
      default: '1.5-Km, Defence Road, Bhobtian Chowk, Off Raiwind Road, Opposite The University of Lahore, Lahore - 54000, Pakistan',
    },
    currency: { type: String, default: 'PKR' },
    freeShippingThreshold: { type: Number, default: 2000 },
    standardShippingCost: { type: Number, default: 200 },
    expressShippingCost: { type: Number, default: 450 },
    returnWindowDays: { type: Number, default: 30 },
    smtpHost: { type: String, default: process.env.EMAIL_HOST || 'smtp.gmail.com' },
    smtpPort: { type: Number, default: Number(process.env.EMAIL_PORT || 587) },
    smtpUser: { type: String, default: process.env.EMAIL_USER || '' },
    smtpPass: { type: String, default: process.env.EMAIL_PASS || '' },
    smtpFrom: { type: String, default: process.env.EMAIL_FROM || 'wecare@shopassistai.com' },
    stripeEnabled: { type: Boolean, default: true },
    stripePublishableKey: { type: String, default: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || '' },
    stripeSecretKey: { type: String, default: '', select: false },
    openaiApiKey: { type: String, default: '', select: false },
    codEnabled: { type: Boolean, default: true },
    aiEnabled: { type: Boolean, default: true },
    aiBotName: { type: String, default: 'ShopAssist AI' },
    aiEscalationKeywords: {
      type: [String],
      default: ['human', 'agent', 'manager', 'supervisor', 'complaint', 'lawsuit', 'fraud', 'damaged', 'wrong item'],
    },
  },
  { timestamps: true }
);

const StoreSettings: Model<IStoreSettings> =
  mongoose.models.StoreSettings || mongoose.model<IStoreSettings>('StoreSettings', StoreSettingsSchema);
export default StoreSettings;
