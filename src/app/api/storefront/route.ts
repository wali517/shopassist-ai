import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import connectDB from '@/lib/mongodb';
import StoreContent from '@/lib/models/StoreContent';
import { ensureSeeded } from '@/lib/seed';
import { getAdminFromRequest } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await connectDB();
    await ensureSeeded();
    const content = await StoreContent.findOne({ key: 'global' }).select('-__v').lean();
    return NextResponse.json({ success: true, data: content || null });
  } catch (error) {
    console.error('GET /api/storefront error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to load storefront content from MongoDB' },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const admin = await getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();
    const body = await request.json();

    const allowedFields = [
      'logoUrl',
      'paymentIcons',
      'headerTopLinks',
      'drawerTabs',
      'editSpotlights',
      'heroSlides',
      'newInCards',
      'verticalShowcase',
      'trendGrid',
      'trendingTabs',
      'inspirationLooks',
      'serviceBar',
      'searchSuggestions',
      'policies',
      'chatbotGreeting',
      'chatbotQuickActions',
      'categoryQuickLinks',
      'sizeChart',
      'filterOptions',
    ];

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const update: Record<string, any> = {};
    for (const k of allowedFields) {
      if (body[k] !== undefined) {
        update[k] = body[k];
      }
    }

    const updated = await StoreContent.findOneAndUpdate(
      { key: 'global' },
      { $set: update },
      { new: true, upsert: true }
    ).lean();

    revalidatePath('/', 'layout');

    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    console.error('PUT /api/storefront error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update storefront content' },
      { status: 500 }
    );
  }
}
