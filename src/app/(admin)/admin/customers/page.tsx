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
      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left">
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
