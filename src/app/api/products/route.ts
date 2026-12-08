import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Product from '@/lib/models/Product';
import Category from '@/lib/models/Category';
import { ensureSeeded } from '@/lib/seed';
import { getAdminFromRequest } from '@/lib/adminAuth';

export async function GET(request: NextRequest) {
  try {
    await connectDB();
    await ensureSeeded();

    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category');
    const search = searchParams.get('search');
    const minPrice = searchParams.get('minPrice');
    const maxPrice = searchParams.get('maxPrice');
    const size = searchParams.get('size');
    const color = searchParams.get('color');
    const sort = searchParams.get('sort') || 'createdAt_desc';
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '12', 10);
    const featured = searchParams.get('featured');
    const trending = searchParams.get('trending');
    const sale = searchParams.get('sale');
    const includeInactive = searchParams.get('includeInactive') === 'true';

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const filter: Record<string, any> = includeInactive ? {} : { isActive: true };

    if (category && category !== 'all') {
      const categoryDoc = await Category.findOne({
        $or: [{ slug: category.toLowerCase() }, ...(category.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: category }] : [])],
      })
        .select('_id')
        .lean();
      if (categoryDoc) {
        filter.category = categoryDoc._id;
      } else if (category === 'woman') {
        const womenCats = await Category.find({ slug: { $in: ['ready-to-wear', 'unstitched', 'west'] } })
          .select('_id')
          .lean();
        filter.category = { $in: womenCats.map((c) => c._id) };
      } else if (category === 'combo-picks') {
        filter.tags = { $in: ['combo'] };
      }
    }

    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: regex }, { description: regex }, { sku: regex }, { tags: regex }, { material: regex }];
    }

    if (minPrice || maxPrice) {
      filter.price = {};
      if (minPrice) filter.price.$gte = parseFloat(minPrice);
      if (maxPrice) filter.price.$lte = parseFloat(maxPrice);
    }

    if (size) {
      filter.sizes = { $in: size.split(',') };
    }

    if (color) {
      filter.colors = { $in: color.split(',').map((c) => new RegExp(c, 'i')) };
    }

    if (featured === 'true') filter.isFeatured = true;
    if (trending === 'true') filter.isTrending = true;
    if (sale === 'true') filter.comparePrice = { $gt: 0 };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const sortMap: Record<string, any> = {
      createdAt_desc: { createdAt: -1 },
      newest: { createdAt: -1 },
      createdAt_asc: { createdAt: 1 },
      price_asc: { price: 1 },
      price_desc: { price: -1 },
      name_asc: { name: 1 },
      rating_desc: { rating: -1 },
      bestselling: { soldCount: -1 },
    };
    const sortObj = sortMap[sort] || { createdAt: -1 };
    const skip = (page - 1) * limit;

    const fullPayload = searchParams.get('full') === 'true';
    const [products, total] = await Promise.all([
      Product.find(filter)
        .select(fullPayload ? '-__v' : '-description -careInstructions -modelInfo -__v')
        .populate('category', 'name slug')
        .sort(sortObj)
        .skip(skip)
        .limit(limit)
        .lean(),
      Product.countDocuments(filter),
    ]);

    return NextResponse.json(
      {
        success: true,
        data: products,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      },
      {
        headers: includeInactive
          ? { 'Cache-Control': 'no-store' }
          : { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60' },
      }
    );
  } catch (error) {
    console.error('GET /api/products error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch products' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();
    const body = await request.json();

    const {
      name,
      slug,
      description,
      shortDescription,
      price,
      comparePrice,
      sku,
      stock,
      lowStockThreshold,
      category,
      subcategory,
      images,
      tags,
      attributes,
      sizes,
      colors,
      material,
      careInstructions,
      modelInfo,
      badge,
      isActive,
      isFeatured,
      isTrending,
    } = body;

    if (!name || !description || price === undefined || !sku || !category) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields: name, description, price, sku, category' },
        { status: 400 }
      );
    }

    const finalSlug = (slug || name).toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');

    const product = await Product.create({
      name,
      slug: finalSlug,
      description,
      shortDescription,
      price: Number(price),
      comparePrice: comparePrice ? Number(comparePrice) : undefined,
      sku,
      stock: Number(stock || 0),
      lowStockThreshold: Number(lowStockThreshold || 5),
      category,
      subcategory,
      images: images || [],
      tags: tags || [],
      attributes: attributes || [],
      sizes: sizes || [],
      colors: colors || [],
      material,
      careInstructions,
      modelInfo,
      badge,
      isActive: isActive !== undefined ? isActive : true,
      isFeatured: Boolean(isFeatured),
      isTrending: Boolean(isTrending),
    });

    await product.populate('category', 'name slug');
    return NextResponse.json({ success: true, data: product }, { status: 201 });
  } catch (error: unknown) {
    console.error('POST /api/products error:', error);
    if ((error as { code?: number }).code === 11000) {
      return NextResponse.json(
        { success: false, error: 'Product with this slug or SKU already exists' },
        { status: 409 }
      );
    }
    return NextResponse.json({ success: false, error: 'Failed to create product' }, { status: 500 });
  }
}
