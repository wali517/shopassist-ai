import { NextRequest, NextResponse } from 'next/server';
import { seedDatabase } from '@/lib/seed';
import { getAdminFromRequest } from '@/lib/adminAuth';

export async function GET(request: NextRequest) {
  try {
    const admin = await getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const force = new URL(request.url).searchParams.get('force') === 'true';
    if (force && process.env.NODE_ENV === 'production') {
      return NextResponse.json(
        { success: false, error: 'Force re-seeding is disabled in production' },
        { status: 403 }
      );
    }

    const result = await seedDatabase(force);
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error('GET /api/seed error:', error);
    return NextResponse.json({ success: false, error: 'Failed to seed database' }, { status: 500 });
  }
}
