'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Eye } from 'lucide-react';
import AdminPagination from '@/components/admin/AdminPagination';
import { SkeletonBox } from '@/components/ui/Skeletons';

export default function AdminCustomersPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [customers, setCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  useEffect(() => {
    fetch('/api/users', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => setCustomers(j.data || []))
      .finally(() => setLoading(false));
  }, []);

  const totalPages = Math.max(1, Math.ceil(customers.length / Math.max(1, pageSize)));
  const currentPage = Math.min(page, totalPages);
  const paginatedCustomers = customers.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return (
    <div className="bg-white border border-[#e5e5e5] rounded-2xl overflow-hidden shadow-xs">
      <div className="p-5 border-b border-[#efefef]">
        <h2 className="text-black font-semibold text-sm uppercase tracking-[0.06em]">
          Registered Customers ({customers.length})
        </h2>
      </div>
      <div className="md:hidden divide-y divide-[#f2f2f2]">
        {loading ? (
          <div className="p-4 space-y-3">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="space-y-2">
                <SkeletonBox className="h-4 w-36" />
                <SkeletonBox className="h-3 w-48" />
              </div>
            ))}
          </div>
        ) : (
          paginatedCustomers.map((c) => (
            <div key={c._id} className="p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-black truncate">{c.name}</div>
                  <div className="text-[11px] text-[#666666] truncate">{c.email}</div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                    c.isActive !== false
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-red-50 text-red-700 border border-red-200'
                  }`}
                >
                  {c.isActive !== false ? 'Active' : 'Suspended'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1">
                <div className="text-xs text-[#444444]">
                  {c.orderCount} orders · <strong className="text-black">Rs. {(c.totalSpent || 0).toLocaleString()}</strong>
                </div>
                <Link
                  href={`/admin/customers/${c._id}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] border border-[#e5e5e5] bg-white hover:border-black text-xs font-semibold text-black"
                >
                  <Eye className="w-3.5 h-3.5" /> Manage
                </Link>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="hidden md:block overflow-x-auto">
        <table className="w-full min-w-[640px] text-xs text-left">
          <thead className="border-b border-[#efefef] text-[#666666] bg-[#fafafa] uppercase tracking-wider text-[10px]">
            <tr>
              <th className="p-4">Name</th>
              <th className="p-4">Email</th>
              <th className="p-4">Orders</th>
              <th className="p-4">Total Spent</th>
              <th className="p-4">Status</th>
              <th className="p-4 text-right">Details / Access</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f2f2f2]">
            {loading ? (
              Array.from({ length: 6 }).map((_, rIdx) => (
                <tr key={rIdx}>
                  <td className="p-4"><SkeletonBox className="h-3.5 w-28" /></td>
                  <td className="p-4"><SkeletonBox className="h-3.5 w-40" /></td>
                  <td className="p-4"><SkeletonBox className="h-3.5 w-10" /></td>
                  <td className="p-4"><SkeletonBox className="h-3.5 w-20" /></td>
                  <td className="p-4"><SkeletonBox className="h-5 w-16 rounded-full" /></td>
                  <td className="p-4 text-right"><SkeletonBox className="h-7 w-20 ml-auto rounded-lg" /></td>
                </tr>
              ))
            ) : (
              paginatedCustomers.map((c) => (
                <tr key={c._id} className="hover:bg-[#fafafa]">
                  <td className="p-4 text-black font-semibold">{c.name}</td>
                  <td className="p-4 text-[#444444]">{c.email}</td>
                  <td className="p-4 text-[#444444]">{c.orderCount}</td>
                  <td className="p-4 text-black font-semibold">
                    Rs. {(c.totalSpent || 0).toLocaleString()}
                  </td>
                  <td className="p-4">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        c.isActive !== false
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-red-50 text-red-700 border border-red-200'
                      }`}
                    >
                      {c.isActive !== false ? 'Active' : 'Suspended'}
                    </span>
                  </td>
                  <td className="p-4 text-right">
                    <Link
                      href={`/admin/customers/${c._id}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[8px] border border-[#e5e5e5] bg-white hover:border-black hover:bg-black hover:text-white text-black transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" /> Manage
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <AdminPagination
        page={currentPage}
        pageSize={pageSize}
        totalItems={customers.length}
        itemLabel="customers"
        onPageChange={setPage}
        onPageSizeChange={(sz) => {
          setPageSize(sz);
          setPage(1);
        }}
      />
    </div>
  );
}
