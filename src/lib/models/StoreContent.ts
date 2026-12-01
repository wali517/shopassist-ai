import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IStoreContent extends Document {
  key: string;
  logoUrl: string;
  paymentIcons: {
    mastercard: string;
    visa: string;
  };
  headerTopLinks: {
    label: string;
    href: string;
    underlined?: boolean;
  }[];
  drawerTabs: {
    tab: 'WOMAN' | 'FRAGRANCES' | 'THE EDIT';
    items: {
      label: string;
      href: string;
      sublinks?: { label: string; href: string }[];
    }[];
  }[];
  editSpotlights: {
    title: string;
    subtitle: string;
    href: string;
    image: string;
  }[];
  heroSlides: {
    id: number;
    image: string;
    mobileImage: string;
    heading: string;
    links: { label: string; href: string }[];
  }[];
  newInCards: {
    label: string;
    href: string;
    image: string;
  }[];
  verticalShowcase: {
    id: string;
    title: string;
    description: string;
    image: string;
    mobileImage: string;
    links: { label: string; href: string }[];
  }[];
  trendGrid: {
    title: string;
    href: string;
    image: string;
  }[];
  trendingTabs: {
    key: string;
    label: string;
  }[];
  inspirationLooks: {
    handle: string;
    quote: string;
    href: string;
    productSlug: string;
    productName: string;
    sku: string;
    price: number;
    color: string;
    sizes: string[];
    image: string;
  }[];
  serviceBar: {
    label: string;
    href: string;
    icon: string;
  }[];
  searchSuggestions: string[];
  policies: {
    id: string;
    slug: string;
    title: string;
    section: string;
    summary: string;
    keywords: string[];
  }[];
  chatbotGreeting: string;
  chatbotQuickActions: {
    label: string;
    prompt: string;
  }[];
  categoryQuickLinks: {
    label: string;
    href: string;
  }[];
  sizeChart: {
    size: string;
    chest: string;
    shoulder: string;
    length: string;
  }[];
  filterOptions?: {
    sizes: string[];
    colors: string[];
    pricePresets: { label: string; min: string; max: string }[];
    sortOptions: { value: string; label: string }[];
  };
  updatedAt: Date;
}

const StoreContentSchema = new Schema<IStoreContent>(
  {
    key: { type: String, required: true, unique: true, default: 'global' },
    logoUrl: { type: String, required: true },
    paymentIcons: {
      mastercard: { type: String, required: true },
      visa: { type: String, required: true },
    },
    headerTopLinks: [
      {
        label: { type: String, required: true },
        href: { type: String, required: true },
        underlined: { type: Boolean, default: false },
      },
    ],
    drawerTabs: [
      {
        tab: { type: String, enum: ['WOMAN', 'FRAGRANCES', 'THE EDIT'], required: true },
        items: [
          {
            label: { type: String, required: true },
            href: { type: String, required: true },
            sublinks: [{ label: String, href: String }],
          },
        ],
      },
    ],
    editSpotlights: [
      {
        title: { type: String, required: true },
        subtitle: { type: String, required: true },
        href: { type: String, required: true },
        image: { type: String, required: true },
      },
    ],
    heroSlides: [
      {
        id: { type: Number, required: true },
        image: { type: String, required: true },
        mobileImage: { type: String, required: true },
        heading: { type: String, required: true },
        links: [{ label: String, href: String }],
      },
    ],
    newInCards: [
      {
        label: { type: String, required: true },
        href: { type: String, required: true },
        image: { type: String, required: true },
      },
    ],
    verticalShowcase: [
      {
        id: { type: String, required: true },
        title: { type: String, required: true },
        description: { type: String, required: true },
        image: { type: String, required: true },
        mobileImage: { type: String, required: true },
        links: [{ label: String, href: String }],
      },
    ],
    trendGrid: [
      {
        title: { type: String, required: true },
        href: { type: String, required: true },
        image: { type: String, required: true },
      },
    ],
    trendingTabs: [{ key: String, label: String }],
    inspirationLooks: [
      {
        handle: String,
        quote: String,
        href: String,
        productSlug: String,
        productName: String,
        sku: String,
        price: Number,
        color: String,
        sizes: [String],
        image: String,
      },
    ],
    serviceBar: [{ label: String, href: String, icon: String }],
    searchSuggestions: [String],
    policies: [
      {
        id: { type: String, required: true },
        slug: { type: String, required: true },
        title: { type: String, required: true },
        section: { type: String, required: true },
        summary: { type: String, required: true },
        keywords: [String],
      },
    ],
    chatbotGreeting: { type: String, default: '' },
    chatbotQuickActions: [{ label: String, prompt: String }],
    categoryQuickLinks: [{ label: String, href: String }],
    sizeChart: [{ size: String, chest: String, shoulder: String, length: String }],
    filterOptions: {
      sizes: [String],
      colors: [String],
      pricePresets: [{ label: String, min: String, max: String }],
      sortOptions: [{ value: String, label: String }],
    },
  },
  { timestamps: true }
);

const StoreContent: Model<IStoreContent> =
  mongoose.models.StoreContent || mongoose.model<IStoreContent>('StoreContent', StoreContentSchema);

export default StoreContent;
