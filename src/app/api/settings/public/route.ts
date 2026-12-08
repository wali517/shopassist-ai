import { NextResponse } from 'next/server';
import { getServerStoreBootstrap } from '@/lib/serverStore';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const { settings } = await getServerStoreBootstrap();
    return NextResponse.json(
      {
        success: true,
        data: settings,
      },
      {
        headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120' },
      }
    );
  } catch (error) {
    console.error('GET /api/settings/public error:', error);
    return NextResponse.json({ success: false, error: 'Failed to load public settings' }, { status: 500 });
  }
}
