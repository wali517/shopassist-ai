'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Search, Eye } from 'lucide-react';
import { subscribeStoreSync } from '@/lib/sync';
import AdminPagination from '@/components/admin/AdminPagination';
import { SkeletonBox } from '@/components/ui/Skeletons';

export default function AdminOrdersPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [orders, setOrders] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [totalOrders, setTotalOrders] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(pageSize),
    });
    if (statusFilter !== 'all') params.set('status', statusFilter);
    if (activeSearch.trim()) params.set('search', activeSearch.trim());
    fetch(`/api/orders?${params.toString()}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => {
        setOrders(j.data || []);
        setTotalOrders(j.pagination?.total ?? (j.data || []).length);
      })
      .finally(() => setLoading(false));
  }, [page, pageSize, statusFilter, activeSearch]);

  useEffect(() => {
    load();
    return subscribeStoreSync((topic) => {
      if (topic === 'all' || topic === 'orders') load();
    });
  }, [load]);

  return (
    <div className="space-y-4 lg:space-y-5">
      {/* Desktop: status pills above search bar */}
      <div className="hidden lg:flex flex-wrap gap-2">
        {['all', 'pending', 'confirmed', 'processing', 'shipped', 'delivered', 'return_requested', 'cancelled'].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => {
              setStatusFilter(st);
              setPage(1);
            }}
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
          setPage(1);
          setActiveSearch(search.trim());
        }}
        className="flex gap-2"
      >
        <div className="flex items-center gap-2 bg-white border border-[#e5e5e5] hover:border-black rounded-[10px] px-3.5 py-2.5 flex-1 min-w-0 transition-colors">
          <Search className="w-4 h-4 text-neutral-400 shrink-0" />
          <input
            value={search}
            onChange={(e) => {
              const v = e.target.value;
              setSearch(v);
              setPage(1);
              setActiveSearch(v.trim());
            }}
            placeholder="Search by order #, customer name or email..."
            className="bg-transparent text-sm text-black placeholder-neutral-400 outline-none flex-1 min-w-0"
          />
        </div>
        <button
          type="submit"
          className="px-5 py-2 bg-black hover:bg-neutral-800 text-white rounded-[10px] text-xs font-semibold uppercase tracking-wider cursor-pointer"
        >
          Search
        </button>
      </form>

      {/* Mobile & Tablet: single selected filter dropdown under search bar */}
      <div className="lg:hidden flex items-center gap-2">
        <label htmlFor="mobile-order-status-filter" className="text-xs font-semibold uppercase tracking-wider text-[#555555] shrink-0">
          Status:
        </label>
        <select
          id="mobile-order-status-filter"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="flex-1 bg-white border border-[#e5e5e5] hover:border-black text-black text-xs font-semibold uppercase tracking-wide rounded-[10px] px-3.5 py-2.5 outline-none transition-colors"
        >
          {['all', 'pending', 'confirmed', 'processing', 'shipped', 'delivered', 'return_requested', 'cancelled'].map((st) => (
            <option key={st} value={st}>
              {st === 'all' ? 'All Orders' : st.replace('_', ' ')}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white border border-[#e5e5e5] rounded-2xl overflow-hidden shadow-xs">
        <div className="md:hidden divide-y divide-[#f2f2f2]">
          {loading ? (
            <div className="p-4 space-y-3">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="space-y-2">
                  <div className="flex justify-between">
                    <SkeletonBox className="h-4 w-28" />
                    <SkeletonBox className="h-5 w-20 rounded-full" />
                  </div>
                  <SkeletonBox className="h-3.5 w-48" />
                </div>
              ))}
            </div>
          ) : orders.length === 0 ? (
            <div className="p-8 text-center text-xs text-neutral-500">No orders found</div>
          ) : (
            orders.map((o) => (
              <div key={o._id} className="p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-black text-xs">{o.orderNumber}</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#f4f4f6] border border-[#e5e5e5] text-[#222222] uppercase text-[10px] font-medium">
                    {o.status.replace('_', ' ')}
                  </span>
                </div>
                <div className="text-xs text-[#444444]">
                  {o.shippingAddress?.name || o.guestName || 'Guest'} · {new Date(o.createdAt).toLocaleDateString()}
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <div>
                    <div className="text-xs font-bold text-black">${o.total.toLocaleString()}</div>
                    <div className="text-[10px] text-[#666666] uppercase font-medium">
                      {o.paymentStatus}
                    </div>
                  </div>
                  <Link
                    href={`/admin/orders/${o._id}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] border border-[#e5e5e5] bg-white hover:border-black text-xs font-semibold text-black"
                  >
                    <Eye className="w-3.5 h-3.5" /> Open
                  </Link>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full min-w-[700px] text-xs text-left">
            <thead className="border-b border-[#efefef] text-[#666666] uppercase tracking-wider text-[10px] bg-[#fafafa]">
              <tr>
                <th className="p-4">Order #</th>
                <th className="p-4">Customer</th>
                <th className="p-4">Date</th>
                <th className="p-4">Payment</th>
                <th className="p-4">Total</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f2f2f2]">
              {loading ? (
                Array.from({ length: 6 }).map((_, rIdx) => (
                  <tr key={rIdx}>
                    <td className="p-4"><SkeletonBox className="h-3.5 w-24" /></td>
                    <td className="p-4"><SkeletonBox className="h-3.5 w-28" /></td>
                    <td className="p-4"><SkeletonBox className="h-3.5 w-20" /></td>
                    <td className="p-4"><SkeletonBox className="h-3.5 w-24" /></td>
                    <td className="p-4"><SkeletonBox className="h-3.5 w-16" /></td>
                    <td className="p-4"><SkeletonBox className="h-5 w-20 rounded-full" /></td>
                    <td className="p-4 text-right"><SkeletonBox className="h-7 w-16 ml-auto rounded-lg" /></td>
                  </tr>
                ))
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
                    <td className="p-4 text-[#555555] uppercase font-medium">{o.paymentStatus}</td>
                    <td className="p-4 font-bold text-black">${o.total.toLocaleString()}</td>
                    <td className="p-4">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#f4f4f6] border border-[#e5e5e5] text-[#222222] uppercase text-[10px] font-medium">
                        {o.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <Link
                        href={`/admin/orders/${o._id}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[8px] border border-[#e5e5e5] bg-white hover:border-black hover:bg-black hover:text-white text-black transition-colors"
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

        <AdminPagination
          page={page}
          pageSize={pageSize}
          totalItems={totalOrders}
          itemLabel="orders"
          onPageChange={setPage}
          onPageSizeChange={(sz) => {
            setPageSize(sz);
            setPage(1);
          }}
        />
      </div>
    </div>
  );
}
