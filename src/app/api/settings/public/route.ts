import { NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import StoreSettings from '@/lib/models/StoreSettings';
import { ensureSeeded } from '@/lib/seed';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await connectDB();
    await ensureSeeded();
    const settings = await StoreSettings.findOne({ key: 'global' }).lean();
    return NextResponse.json({
      success: true,
      data: {
        storeName: settings?.storeName || 'ShopAssist AI',
        supportEmail: settings?.supportEmail || 'wecare@shopassistai.com',
        supportPhone: settings?.supportPhone || '+92 (0)42 111-738-245',
        address:
          settings?.address ||
          '1.5-Km, Defence Road, Bhobtian Chowk, Off Raiwind Road, Opposite The University of Lahore, Lahore - 54000, Pakistan',
        freeShippingThreshold: settings?.freeShippingThreshold ?? 2000,
        standardShippingCost: settings?.standardShippingCost ?? 200,
        expressShippingCost: settings?.expressShippingCost ?? 450,
        returnWindowDays: settings?.returnWindowDays ?? 30,
        stripeEnabled: settings?.stripeEnabled ?? true,
        stripePublishableKey:
          settings?.stripePublishableKey || process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || '',
        codEnabled: settings?.codEnabled ?? true,
        aiEnabled: settings?.aiEnabled ?? true,
        aiBotName: settings?.aiBotName || 'ShopAssist AI',
      },
    });
  } catch (error) {
    console.error('GET /api/settings/public error:', error);
    return NextResponse.json({ success: false, error: 'Failed to load public settings' }, { status: 500 });
  }
}
