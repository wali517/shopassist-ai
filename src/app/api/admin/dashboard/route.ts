import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Order from '@/lib/models/Order';
import Product from '@/lib/models/Product';
import User from '@/lib/models/User';
import Return from '@/lib/models/Return';
import Ticket from '@/lib/models/Ticket';
import AISession from '@/lib/models/AISession';
import { getAdminFromRequest } from '@/lib/adminAuth';
import { ensureSeeded } from '@/lib/seed';

export async function GET(request: NextRequest) {
  try {
    const admin = await getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();
    await ensureSeeded();

    const [
      totalOrders,
      revenueAgg,
      totalCustomers,
      totalProducts,
      lowStockProducts,
      recentOrders,
      orderStatusAgg,
      totalConversations,
      resolvedConversations,
      pendingTickets,
      returnRequests,
      refundRequests,
      ratingAgg,
    ] = await Promise.all([
      Order.countDocuments(),
      Order.aggregate([
        { $match: { status: { $ne: 'cancelled' } } },
        { $group: { _id: null, total: { $sum: '$total' } } },
      ]),
      User.countDocuments({ role: 'customer' }),
      Product.countDocuments({ isActive: true }),
      Product.find({ $expr: { $lte: ['$stock', '$lowStockThreshold'] } })
        .select('name sku stock lowStockThreshold price')
        .limit(8)
        .lean(),
      Order.find({})
        .select('orderNumber guestName shippingAddress.name total status paymentStatus createdAt')
        .sort({ createdAt: -1 })
        .limit(8)
        .lean(),
      Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      AISession.countDocuments(),
      AISession.countDocuments({ resolved: true }),
      Ticket.countDocuments({ status: { $in: ['open', 'in_progress', 'waiting_customer'] } }),
      Return.countDocuments(),
      Return.countDocuments({ refundStatus: { $in: ['initiated', 'completed'] } }),
      AISession.aggregate([
        { $match: { satisfactionRating: { $exists: true, $gt: 0 } } },
        { $group: { _id: null, avg: { $avg: '$satisfactionRating' } } },
      ]),
    ]);

    const totalRevenue = revenueAgg[0]?.total || 0;
    const aiResolutionRate =
      totalConversations > 0 ? Number(((resolvedConversations / totalConversations) * 100).toFixed(1)) : 0;
    const customerSatisfaction = ratingAgg[0]?.avg ? Number(ratingAgg[0].avg.toFixed(1)) : 4.8;

    return NextResponse.json({
      success: true,
      data: {
        totalOrders,
        totalRevenue,
        totalCustomers,
        totalProducts,
        lowStockProducts,
        recentOrders,
        orderStatusBreakdown: orderStatusAgg.map((s) => ({ status: s._id, count: s.count })),
        aiStats: {
          totalConversations,
          resolvedConversations,
          pendingTickets,
          returnRequests,
          refundRequests,
          aiResolutionRate,
          customerSatisfaction,
        },
      },
    });
  } catch (error) {
    console.error('GET /api/admin/dashboard error:', error);
    return NextResponse.json({ success: false, error: 'Failed to load dashboard stats' }, { status: 500 });
  }
}
