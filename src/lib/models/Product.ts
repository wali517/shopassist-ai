import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IProduct extends Document {
  _id: mongoose.Types.ObjectId;
  name: string;
  slug: string;
  description: string;
  shortDescription?: string;
  price: number;
  comparePrice?: number;
  sku: string;
  stock: number;
  lowStockThreshold: number;
  category: mongoose.Types.ObjectId;
  subcategory?: string;
  images: string[];
  tags: string[];
  attributes: { name: string; value: string }[];
  sizes: string[];
  colors: string[];
  material?: string;
  careInstructions?: string;
  modelInfo?: string;
  badge?: string;
  isActive: boolean;
  isFeatured: boolean;
  isTrending: boolean;
  rating: number;
  reviewCount: number;
  soldCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const ProductSchema = new Schema<IProduct>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, required: true },
    shortDescription: { type: String },
    price: { type: Number, required: true, min: 0 },
    comparePrice: { type: Number, min: 0 },
    sku: { type: String, required: true, unique: true },
    stock: { type: Number, required: true, default: 0, min: 0 },
    lowStockThreshold: { type: Number, default: 5 },
    category: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
    subcategory: { type: String },
    images: [{ type: String }],
    tags: [{ type: String }],
    attributes: [{ name: String, value: String }],
    sizes: [{ type: String }],
    colors: [{ type: String }],
    material: { type: String },
    careInstructions: { type: String },
    modelInfo: { type: String },
    badge: { type: String },
    isActive: { type: Boolean, default: true },
    isFeatured: { type: Boolean, default: false },
    isTrending: { type: Boolean, default: false },
    rating: { type: Number, default: 4.6, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0 },
    soldCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

ProductSchema.index({ name: 'text', description: 'text', tags: 'text', material: 'text' });
ProductSchema.index({ category: 1, isActive: 1, createdAt: -1 });
ProductSchema.index({ isActive: 1, createdAt: -1 });
ProductSchema.index({ isActive: 1, soldCount: -1 });
ProductSchema.index({ price: 1 });

const Product: Model<IProduct> =
  mongoose.models.Product || mongoose.model<IProduct>('Product', ProductSchema);
export default Product;
