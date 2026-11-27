'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Search, Eye } from 'lucide-react';
import { subscribeStoreSync } from '@/lib/sync';

export default function AdminOrdersPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [orders, setOrders] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    const params = new URLSearchParams({ limit: '50' });
    if (statusFilter !== 'all') params.set('status', statusFilter);
    if (search.trim()) params.set('search', search.trim());
    fetch(`/api/orders?${params.toString()}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => setOrders(j.data || []))
      .finally(() => setLoading(false));
  }, [statusFilter, search]);

  useEffect(() => {
    load();
    return subscribeStoreSync((topic) => {
      if (topic === 'all' || topic === 'orders') load();
    });
  }, [load]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {['all', 'pending', 'confirmed', 'processing', 'shipped', 'delivered', 'return_requested', 'cancelled'].map((st) => (
          <button
            key={st}
            onClick={() => setStatusFilter(st)}
            className={`px-3.5 py-1.5 rounded-[10px] text-xs font-semibold uppercase tracking-wide cursor-pointer transition-colors ${
              statusFilter === st
                ? 'bg-black text-white'
                : 'bg-white border border-[#e5e5e5] text-[#555555] hover:border-black hover:text-black'
            }`}
          >
            {st.replace('_', ' ')}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          load();
        }}
        className="flex gap-2"
      >
        <div className="flex items-center gap-2 bg-white border border-[#e5e5e5] rounded-[10px] px-3.5 py-2.5 flex-1">
          <Search className="w-4 h-4 text-neutral-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by order #, customer name or email..."
            className="bg-transparent text-sm text-black placeholder-neutral-400 outline-none flex-1"
          />
        </div>
        <button
          type="submit"
          className="px-5 py-2 bg-black hover:bg-neutral-800 text-white rounded-[10px] text-xs font-semibold uppercase tracking-wider cursor-pointer"
        >
          Search
        </button>
      </form>

      <div className="bg-white border border-[#e5e5e5] rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="border-b border-[#efefef] text-[#666666] uppercase tracking-wider text-[10px] bg-[#fafafa]">
              <tr>
                <th className="p-4">Order #</th>
                <th className="p-4">Customer</th>
                <th className="p-4">Date</th>
                <th className="p-4">Payment</th>
                <th className="p-4">Status</th>
                <th className="p-4">Total</th>
                <th className="p-4 text-right">Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f2f2f2]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-neutral-500">Loading orders...</td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-neutral-500">No orders found</td>
                </tr>
              ) : (
                orders.map((o) => (
                  <tr key={o._id} className="hover:bg-[#fafafa]">
                    <td className="p-4 font-bold text-black">{o.orderNumber}</td>
                    <td className="p-4 text-[#222222]">{o.shippingAddress?.name || o.guestName || 'Guest'}</td>
                    <td className="p-4 text-[#666666]">{new Date(o.createdAt).toLocaleDateString()}</td>
                    <td className="p-4 text-[#555555] uppercase">{o.paymentMethod} ({o.paymentStatus})</td>
                    <td className="p-4">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#f4f4f6] border border-[#e5e5e5] text-[#222222] uppercase text-[10px] font-medium">
                        {o.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="p-4 font-bold text-black">Rs. {o.total.toLocaleString()}</td>
                    <td className="p-4 text-right">
                      <Link
                        href={`/admin/orders/${o._id}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[8px] border border-[#e5e5e5] bg-white hover:bg-black hover:text-white text-black transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" /> Open
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
