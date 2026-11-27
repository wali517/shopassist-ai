import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Category from '@/lib/models/Category';
import Product from '@/lib/models/Product';
import { ensureSeeded } from '@/lib/seed';
import { getAdminFromRequest } from '@/lib/adminAuth';

interface CategoryTreeNode {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  image?: string;
  parent?: string | null;
  isActive: boolean;
  sortOrder: number;
  productCount: number;
  children: CategoryTreeNode[];
}

export async function GET(request: NextRequest) {
  try {
    await connectDB();
    await ensureSeeded();

    const includeInactive = new URL(request.url).searchParams.get('includeInactive') === 'true';
    const categories = await Category.find(includeInactive ? {} : { isActive: true })
      .sort({ sortOrder: 1, name: 1 })
      .lean();

    const productCounts = await Product.aggregate([
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(productCounts.map((c) => [c._id?.toString(), Number(c.count || 0)]));

    const categoryMap = new Map<string, CategoryTreeNode>();
    const roots: CategoryTreeNode[] = [];

    for (const cat of categories) {
      const id = cat._id.toString();
      categoryMap.set(id, {
        _id: id,
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        image: cat.image,
        parent: cat.parent ? cat.parent.toString() : null,
        isActive: cat.isActive,
        sortOrder: cat.sortOrder,
        productCount: countMap.get(id) || 0,
        children: [],
      });
    }

    for (const node of categoryMap.values()) {
      if (node.parent && categoryMap.has(node.parent)) {
        categoryMap.get(node.parent)!.children.push(node);
      } else {
        roots.push(node);
      }
    }

    return NextResponse.json({ success: true, data: roots });
  } catch (error) {
    console.error('GET /api/categories error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch categories' }, { status: 500 });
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
    const { name, slug, description, image, parent, isActive, sortOrder } = body;

    if (!name) {
      return NextResponse.json({ success: false, error: 'Category name is required' }, { status: 400 });
    }

    const finalSlug = (slug || name).toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');

    const category = await Category.create({
      name,
      slug: finalSlug,
      description,
      image,
      parent: parent || null,
      isActive: isActive !== undefined ? isActive : true,
      sortOrder: sortOrder || 0,
    });

    return NextResponse.json({ success: true, data: category }, { status: 201 });
  } catch (error: unknown) {
    console.error('POST /api/categories error:', error);
    if ((error as { code?: number }).code === 11000) {
      return NextResponse.json({ success: false, error: 'Category with this slug already exists' }, { status: 409 });
    }
    return NextResponse.json({ success: false, error: 'Failed to create category' }, { status: 500 });
  }
}
