import { unstable_cache } from 'next/cache';
import connectDB, { sanitizeMongoError } from '@/lib/mongodb';
import Category from '@/lib/models/Category';
import Product from '@/lib/models/Product';
import StoreContent from '@/lib/models/StoreContent';
import StoreSettings from '@/lib/models/StoreSettings';
import { ensureSeeded } from '@/lib/seed';
import type { PublicStoreSettings, LiveCategory, StorefrontContentData } from '@/components/providers/Providers';
import type { StoreProductCardData } from '@/components/store/ProductCard';

function serializePlain<T>(doc: T): T {
  if (doc === undefined || doc === null) return doc;
  return JSON.parse(JSON.stringify(doc)) as T;
}

async function runWithServerDiagnostics<T>(scope: string, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    const safeErr = sanitizeMongoError(err);
    console.error(`[SSR:${scope}] ${safeErr.name}: ${safeErr.message}`);
    throw safeErr;
  }
}

const CARD_FIELDS =
  'name slug price comparePrice images sizes colors material subcategory sku stock badge rating reviewCount soldCount category isActive isFeatured isTrending';

export interface ServerStoreBootstrap {
  settings: PublicStoreSettings;
  categories: LiveCategory[];
  storefront: StorefrontContentData | null;
}

export const getServerStoreBootstrap = unstable_cache(
  async (): Promise<ServerStoreBootstrap> =>
    runWithServerDiagnostics('getServerStoreBootstrap', async () => {
      await connectDB();
      await ensureSeeded();

      const [settingsDoc, categoryDocs, countAgg, contentDoc] = await Promise.all([
        StoreSettings.findOne({ key: 'global' }).select('-smtpPass -__v').lean(),
        Category.find({ isActive: true }).select('-__v').sort({ sortOrder: 1, name: 1 }).lean(),
        Product.aggregate([{ $match: { isActive: true } }, { $group: { _id: '$category', count: { $sum: 1 } } }]),
        StoreContent.findOne({ key: 'global' }).select('-__v').lean(),
      ]);

      const countMap = new Map(countAgg.map((c) => [c._id?.toString(), Number(c.count || 0)]));
      const categories: LiveCategory[] = categoryDocs.map((c) => ({
        _id: c._id.toString(),
        name: c.name,
        slug: c.slug,
        description: c.description,
        image: c.image,
        productCount: countMap.get(c._id.toString()) || 0,
      }));

      const settings: PublicStoreSettings = {
        storeName: settingsDoc?.storeName || '',
        supportEmail: settingsDoc?.supportEmail || '',
        supportPhone: settingsDoc?.supportPhone || '',
        address: settingsDoc?.address || '',
        freeShippingThreshold: settingsDoc?.freeShippingThreshold ?? 75,
        standardShippingCost: settingsDoc?.standardShippingCost ?? 5,
        expressShippingCost: settingsDoc?.expressShippingCost ?? 15,
        returnWindowDays: settingsDoc?.returnWindowDays ?? 30,
        stripeEnabled: settingsDoc?.stripeEnabled ?? true,
        stripePublishableKey:
          settingsDoc?.stripePublishableKey || process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || '',
        codEnabled: settingsDoc?.codEnabled ?? true,
        aiEnabled: settingsDoc?.aiEnabled ?? true,
        aiBotName: settingsDoc?.aiBotName || '',
      };

      return {
        settings,
        categories,
        storefront: contentDoc ? serializePlain(contentDoc as unknown as StorefrontContentData) : null,
      };
    }),
  ['server-store-bootstrap'],
  { revalidate: 60, tags: ['storefront'] }
);

export const getServerHomeTrending = unstable_cache(
  async (): Promise<Record<string, StoreProductCardData[]>> =>
    runWithServerDiagnostics('getServerHomeTrending', async () => {
      await connectDB();
      await ensureSeeded();

      const cats = await Category.find({
        slug: { $in: ['ready-to-wear', 'unstitched', 'west'] },
        isActive: true,
      })
        .select('_id slug')
        .lean();
      const bySlug = new Map(cats.map((c) => [c.slug, c._id]));

      const queryFor = async (catSlug: string) => {
        const catId = bySlug.get(catSlug);
        if (!catId) return [] as StoreProductCardData[];
        const rows = await Product.find({ isActive: true, category: catId })
          .select(CARD_FIELDS)
          .populate('category', 'name slug')
          .sort({ createdAt: -1 })
          .limit(8)
          .lean();
        return serializePlain(rows as unknown as StoreProductCardData[]);
      };

      const comboRowsPromise = Product.find({ isActive: true, tags: { $in: ['combo'] } })
        .select(CARD_FIELDS)
        .populate('category', 'name slug')
        .sort({ createdAt: -1 })
        .limit(8)
        .lean();

      const [rtw, unstitched, west, combo] = await Promise.all([
        queryFor('ready-to-wear'),
        queryFor('unstitched'),
        queryFor('west'),
        comboRowsPromise.then((r) => serializePlain(r as unknown as StoreProductCardData[])),
      ]);

      return {
        'ready-to-wear': rtw,
        unstitched,
        west,
        'combo-picks': combo,
      };
    }),
  ['server-home-trending'],
  { revalidate: 60, tags: ['storefront'] }
);

export async function getServerProductsList(params: {
  category?: string;
  search?: string;
  minPrice?: string;
  maxPrice?: string;
  size?: string;
  color?: string;
  sort?: string;
  sale?: string;
  featured?: string;
  page?: number;
  limit?: number;
}) {
  return runWithServerDiagnostics('getServerProductsList', async () => {
    await connectDB();
    await ensureSeeded();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const filter: Record<string, any> = { isActive: true };
  if (params.category && params.category !== 'all') {
    const categoryDoc = await Category.findOne({ slug: params.category.toLowerCase() }).select('_id').lean();
    if (categoryDoc) {
      filter.category = categoryDoc._id;
    } else if (params.category === 'woman') {
      const womenCats = await Category.find({ slug: { $in: ['ready-to-wear', 'unstitched', 'west'] } }).select('_id').lean();
      filter.category = { $in: womenCats.map((c) => c._id) };
    } else if (params.category === 'combo-picks') {
      filter.tags = { $in: ['combo'] };
    }
  }
  if (params.search) {
    const regex = new RegExp(params.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { description: regex }, { sku: regex }, { tags: regex }, { material: regex }];
  }
  if (params.minPrice || params.maxPrice) {
    filter.price = {};
    if (params.minPrice) filter.price.$gte = parseFloat(params.minPrice);
    if (params.maxPrice) filter.price.$lte = parseFloat(params.maxPrice);
  }
  if (params.size) filter.sizes = { $in: params.size.split(',') };
  if (params.color) filter.colors = { $in: params.color.split(',').map((c) => new RegExp(c, 'i')) };
  if (params.featured === 'true') filter.isFeatured = true;
  if (params.sale === 'true') filter.comparePrice = { $gt: 0 };

  const sortMap: Record<string, Record<string, 1 | -1>> = {
    createdAt_desc: { createdAt: -1 },
    newest: { createdAt: -1 },
    createdAt_asc: { createdAt: 1 },
    price_asc: { price: 1 },
    price_desc: { price: -1 },
    name_asc: { name: 1 },
    rating_desc: { rating: -1 },
    bestselling: { soldCount: -1 },
  };
  const sortObj = sortMap[params.sort || 'createdAt_desc'] || { createdAt: -1 };
  const limit = params.limit ?? 16;
  const page = Math.max(1, params.page ?? 1);
  const skip = (page - 1) * limit;

  const [products, total] = await Promise.all([
    Product.find(filter)
      .select(CARD_FIELDS)
      .populate('category', 'name slug')
      .sort(sortObj)
      .skip(skip)
      .limit(limit)
      .lean(),
    Product.countDocuments(filter),
  ]);

  return {
    products: serializePlain(products as unknown as StoreProductCardData[]),
    total,
    pages: Math.max(1, Math.ceil(total / limit)),
  };
  });
}

export async function getServerProductDetail(idOrSlug: string) {
  return runWithServerDiagnostics('getServerProductDetail', async () => {
    await connectDB();
    await ensureSeeded();

  const isObjectId = /^[0-9a-fA-F]{24}$/.test(idOrSlug);
  const product = await Product.findOne(isObjectId ? { _id: idOrSlug } : { slug: idOrSlug })
    .select('-__v')
    .populate('category', 'name slug')
    .lean();

  if (!product) return { product: null, related: [] as StoreProductCardData[] };

  const relatedFilter: Record<string, unknown> = {
    isActive: true,
    _id: { $ne: product._id },
  };
  if (product.category && typeof product.category === 'object' && '_id' in product.category) {
    relatedFilter.category = (product.category as { _id: unknown })._id;
  } else if (product.category) {
    relatedFilter.category = product.category;
  }

  const related = await Product.find(relatedFilter)
    .select(CARD_FIELDS)
    .populate('category', 'name slug')
    .sort({ soldCount: -1 })
    .limit(4)
    .lean();

  return {
    product: serializePlain(product),
    related: serializePlain(related as unknown as StoreProductCardData[]),
  };
  });
}
