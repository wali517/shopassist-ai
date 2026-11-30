'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { subscribeStoreSync } from '@/lib/sync';
import { AdminDashboardSkeleton } from '@/components/ui/Skeletons';
import {
  ShoppingCart,
  DollarSign,
  Users,
  Package,
  Bot,
  MessageSquare,
  RotateCcw,
  RefreshCw,
  CheckCircle,
  Clock,
  Star,
  AlertCircle,
  ArrowRight,
  Plus,
  Eye,
} from 'lucide-react';

interface DashboardData {
  totalOrders: number;
  totalRevenue: number;
  totalCustomers: number;
  totalProducts: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  lowStockProducts: any[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  recentOrders: any[];
  orderStatusBreakdown: { status: string; count: number }[];
  aiStats: {
    totalConversations: number;
    resolvedConversations: number;
    pendingTickets: number;
    returnRequests: number;
    refundRequests: number;
    aiResolutionRate: number;
    customerSatisfaction: number;
  };
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(() => {
    fetch('/api/admin/dashboard', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => {
        if (j.success) setData(j.data);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadDashboard();
    return subscribeStoreSync(() => loadDashboard());
  }, [loadDashboard]);

  if (loading) {
    return <AdminDashboardSkeleton />;
  }

  if (!data) {
    return <div className="p-8 text-red-600 text-sm">Failed to load dashboard data.</div>;
  }

  const storeStats = [
    { label: 'Total Orders', value: data.totalOrders.toLocaleString(), icon: ShoppingCart, color: 'text-black bg-[#f4f4f6]', href: '/admin/orders' },
    { label: 'Store Revenue', value: `Rs. ${data.totalRevenue.toLocaleString()}`, icon: DollarSign, color: 'text-emerald-700 bg-emerald-50', href: '/admin/orders' },
    { label: 'Customers', value: data.totalCustomers.toLocaleString(), icon: Users, color: 'text-black bg-[#f4f4f6]', href: '/admin/customers' },
    { label: 'Active Products', value: data.totalProducts.toLocaleString(), icon: Package, color: 'text-amber-700 bg-amber-50', href: '/admin/products' },
  ];

  const aiMetrics = [
    { label: 'Total Customer Conversations', value: data.aiStats.totalConversations, icon: MessageSquare, color: 'text-black', href: '/admin/ai-dashboard' },
    { label: 'Resolved Conversations', value: data.aiStats.resolvedConversations, icon: CheckCircle, color: 'text-emerald-600', href: '/admin/ai-dashboard?status=resolved' },
    { label: 'Pending Tickets', value: data.aiStats.pendingTickets, icon: Clock, color: 'text-amber-600', href: '/admin/tickets' },
    { label: 'Return Requests', value: data.aiStats.returnRequests, icon: RotateCcw, color: 'text-rose-600', href: '/admin/returns' },
    { label: 'Refund Requests', value: data.aiStats.refundRequests, icon: RefreshCw, color: 'text-orange-600', href: '/admin/returns' },
    { label: 'AI Resolution Rate', value: `${data.aiStats.aiResolutionRate}%`, icon: Bot, color: 'text-black', href: '/admin/ai-dashboard?status=resolved' },
    { label: 'Customer Satisfaction', value: `${data.aiStats.customerSatisfaction} / 5`, icon: Star, color: 'text-amber-500', href: '/admin/ai-dashboard?status=rated' },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {storeStats.map((s) => (
          <Link
            key={s.label}
            href={s.href}
            className="block bg-white border border-[#e5e5e5] hover:border-black rounded-2xl p-5 shadow-xs hover:shadow-sm transition-all"
          >
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-4 ${s.color}`}>
              <s.icon className="w-5 h-5" />
            </div>
            <div className="text-2xl font-bold text-black">{s.value}</div>
            <div className="text-[#666666] text-xs mt-1">{s.label}</div>
          </Link>
        ))}
      </div>

      <div className="bg-white border border-[#e5e5e5] rounded-2xl p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-black font-semibold text-sm uppercase tracking-[0.06em]">
              AI Customer Support &amp; Operations Dashboard
            </h2>
            <p className="text-[#666666] text-xs mt-0.5">
              Click any metric to inspect live AI sessions, tickets, returns, or refunds
            </p>
          </div>
          <Link href="/admin/ai-dashboard" className="text-black font-semibold hover:underline text-xs flex items-center gap-1">
            View Full AI Transcripts <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-3">
          {aiMetrics.map((m) => (
            <Link
              key={m.label}
              href={m.href}
              className="block bg-[#f9f9fb] border border-[#ececec] hover:border-black hover:bg-white rounded-xl p-3.5 text-center transition-all"
            >
              <m.icon className={`w-5 h-5 mx-auto mb-2 ${m.color}`} />
              <div className="text-lg font-bold text-black">{m.value}</div>
              <div className="text-[11px] text-[#666666] mt-1 leading-tight">{m.label}</div>
            </Link>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 bg-white border border-[#e5e5e5] rounded-2xl p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h3 className="text-black font-semibold text-sm uppercase tracking-[0.06em]">Recent Orders</h3>
            <Link href="/admin/orders" className="text-black font-semibold hover:underline text-xs flex items-center gap-1">
              Manage Orders <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="md:hidden space-y-2.5">
            {data.recentOrders.map((o) => (
              <Link
                key={o._id}
                href={`/admin/orders/${o._id}`}
                className="block rounded-xl border border-[#ececec] hover:border-black p-3.5 transition-colors bg-[#fafafa]"
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="font-bold text-black text-xs">{o.orderNumber}</span>
                  <span className="px-2 py-0.5 rounded-full bg-white border border-[#e5e5e5] text-[#222222] uppercase text-[10px] font-medium">
                    {o.status}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#555555] truncate">
                    {o.shippingAddress?.name || o.guestName || 'Guest'} · <span className="uppercase">{o.paymentStatus}</span>
                  </span>
                  <span className="font-bold text-black shrink-0">Rs. {o.total.toLocaleString()}</span>
                </div>
              </Link>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full min-w-[540px] text-xs text-left">
              <thead>
                <tr className="text-[#666666] border-b border-[#efefef] uppercase tracking-wider text-[10px]">
                  <th className="pb-3">Order #</th>
                  <th className="pb-3">Customer</th>
                  <th className="pb-3">Payment</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3">Total</th>
                  <th className="pb-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f2f2f2]">
                {data.recentOrders.map((o) => (
                  <tr key={o._id} className="hover:bg-[#fafafa]">
                    <td className="py-3 font-semibold text-black">{o.orderNumber}</td>
                    <td className="py-3 text-[#222222]">{o.shippingAddress?.name || o.guestName || 'Guest'}</td>
                    <td className="py-3 text-[#555555] uppercase">{o.paymentStatus}</td>
                    <td className="py-3">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#f4f4f6] border border-[#e5e5e5] text-[#222222] uppercase text-[10px] font-medium">
                        {o.status}
                      </span>
                    </td>
                    <td className="py-3 text-black font-semibold">Rs. {o.total.toLocaleString()}</td>
                    <td className="py-3 text-right">
                      <Link href={`/admin/orders/${o._id}`} className="text-neutral-500 hover:text-black inline-block">
                        <Eye className="w-4 h-4" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white border border-[#e5e5e5] rounded-2xl p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h3 className="text-black font-semibold text-sm uppercase tracking-[0.06em]">Low Stock Alerts</h3>
            <Link href="/admin/products" className="text-black font-semibold hover:underline text-xs flex items-center gap-1">
              Inventory <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="space-y-2.5">
            {data.lowStockProducts.length === 0 ? (
              <p className="text-xs text-[#666666]">All products are well stocked.</p>
            ) : (
              data.lowStockProducts.map((p) => (
                <Link
                  key={p._id}
                  href={`/admin/products/${p._id}/edit`}
                  className="flex items-center justify-between p-3 bg-red-50 border border-red-200 rounded-xl hover:border-red-400 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-black text-xs font-medium truncate">{p.name}</p>
                    <p className="text-[#666666] text-[11px]">{p.sku}</p>
                  </div>
                  <span className="text-red-600 text-xs font-bold flex items-center gap-1 shrink-0">
                    <AlertCircle className="w-3.5 h-3.5" /> {p.stock} left
                  </span>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="bg-white border border-[#e5e5e5] rounded-2xl p-5 shadow-xs">
        <h3 className="text-black font-semibold text-sm uppercase tracking-[0.06em] mb-3">
          Quick Store Management
        </h3>
        <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2.5 sm:gap-3">
          <Link href="/admin/products/new" className="flex items-center justify-center sm:justify-start gap-2 px-4 py-2.5 rounded-[10px] bg-black hover:bg-neutral-800 text-white text-xs font-semibold">
            <Plus className="w-4 h-4" /> Add Product
          </Link>
          <Link href="/admin/categories" className="flex items-center justify-center sm:justify-start gap-2 px-4 py-2.5 rounded-[10px] bg-white border border-[#e5e5e5] hover:border-black text-black text-xs font-semibold">
            Manage Categories
          </Link>
          <Link href="/admin/orders" className="flex items-center justify-center sm:justify-start gap-2 px-4 py-2.5 rounded-[10px] bg-white border border-[#e5e5e5] hover:border-black text-black text-xs font-semibold">
            Orders &amp; Tracking
          </Link>
          <Link href="/admin/tickets" className="flex items-center justify-center sm:justify-start gap-2 px-4 py-2.5 rounded-[10px] bg-white border border-[#e5e5e5] hover:border-black text-black text-xs font-semibold">
            Support Tickets ({data.aiStats.pendingTickets})
          </Link>
          <Link href="/admin/settings" className="flex items-center justify-center sm:justify-start gap-2 px-4 py-2.5 rounded-[10px] bg-white border border-[#e5e5e5] hover:border-black text-black text-xs font-semibold">
            Settings &amp; Store CMS
          </Link>
        </div>
      </div>
    </div>
  );
}
