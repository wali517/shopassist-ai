import { NextRequest, NextResponse } from 'next/server';
import { seedDatabase } from '@/lib/seed';

export async function GET(request: NextRequest) {
  try {
    const force = new URL(request.url).searchParams.get('force') === 'true';
    const result = await seedDatabase(force);
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error('GET /api/seed error:', error);
    return NextResponse.json({ success: false, error: 'Failed to seed database' }, { status: 500 });
  }
}
