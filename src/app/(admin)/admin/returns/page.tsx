'use client';

import { useCallback, useEffect, useState } from 'react';
import { Check, X, RefreshCw } from 'lucide-react';
import { notifyStoreSync, subscribeStoreSync } from '@/lib/sync';
import AdminPagination from '@/components/admin/AdminPagination';
import { SkeletonBox } from '@/components/ui/Skeletons';
import toast from 'react-hot-toast';

function formatReturnStatus(status: string): string {
  if (status === 'refunded') return 'Refunded';
  if (status === 'rejected') return 'Reject';
  if (status === 'approved') return 'Approved';
  return status;
}

export default function AdminReturnsPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [returns, setReturns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const load = useCallback(() => {
    fetch('/api/returns', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => setReturns(j.data || []))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
    return subscribeStoreSync((topic) => {
      if (topic === 'all' || topic === 'returns') load();
    });
  }, [load]);

  const updateReturn = async (id: string, status: string, refundStatus?: string) => {
    const adminNote = (notesById[id] || '').trim() || undefined;
    const res = await fetch(`/api/returns/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, refundStatus, adminNote }),
    });
    const j = await res.json();
    if (j.success) {
      setNotesById((prev) => ({ ...prev, [id]: '' }));
      notifyStoreSync('returns');
      notifyStoreSync('orders');
      notifyStoreSync('ai');
      if (j.emailStatus?.status === 'sent') {
        toast.success(`Return ${status} & emailed to customer!`);
      } else if (j.emailStatus?.status === 'failed') {
        toast.error(`Return updated, email failed: ${j.emailStatus.error || 'SMTP error'}`);
      } else {
        toast.success(`Return updated to ${status}`);
      }
      load();
    }
  };

  const totalPages = Math.max(1, Math.ceil(returns.length / Math.max(1, pageSize)));
  const currentPage = Math.min(page, totalPages);
  const paginatedReturns = returns.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return (
    <div className="bg-white border border-[#e5e5e5] rounded-2xl overflow-hidden shadow-xs">
      <div className="p-5 border-b border-[#efefef]">
        <h2 className="text-black font-semibold text-sm uppercase tracking-[0.06em]">
          Return &amp; Refund Requests ({returns.length})
        </h2>
      </div>
      <div className="md:hidden divide-y divide-[#f2f2f2]">
        {loading ? (
          <div className="p-4 space-y-3">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="space-y-2">
                <SkeletonBox className="h-4 w-32" />
                <SkeletonBox className="h-3 w-48" />
                <SkeletonBox className="h-8 w-full rounded-lg" />
              </div>
            ))}
          </div>
        ) : (
          paginatedReturns.map((r) => (
            <div key={r._id} className="p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-black">{r.returnNumber}</span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#f4f4f6] border border-[#e5e5e5] text-[#222222] uppercase text-[10px] font-medium">
                  {formatReturnStatus(r.status)}
                </span>
              </div>
              <div className="text-[#444444]">
                Order: <strong className="text-black">{r.orderNumber}</strong> · {r.customerName || r.customerEmail}
              </div>
              <div className="text-[#666666]">{r.reason}</div>
              <div className="font-semibold text-black">
                Rs. {r.refundAmount.toLocaleString()}
              </div>
              <input
                value={notesById[r._id] || ''}
                onChange={(e) =>
                  setNotesById((prev) => ({ ...prev, [r._id]: e.target.value }))
                }
                placeholder="Optional reply note for email..."
                className="w-full bg-white border border-[#e5e5e5] hover:border-black rounded-lg px-3 py-2 text-xs text-black outline-none transition-colors"
              />
              <div className="grid grid-cols-3 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => updateReturn(r._id, 'approved', 'initiated')}
                  className="py-2 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" /> Approve
                </button>
                <button
                  type="button"
                  onClick={() => updateReturn(r._id, 'rejected', 'none')}
                  className="py-2 rounded-lg bg-red-50 text-red-700 border border-red-200 font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" /> Reject
                </button>
                <button
                  type="button"
                  onClick={() => updateReturn(r._id, 'refunded', 'completed')}
                  className="py-2 rounded-lg bg-black text-white font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Refund
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="hidden md:block overflow-x-auto">
        <table className="w-full min-w-[780px] text-xs text-left">
          <thead className="border-b border-[#efefef] text-[#666666] bg-[#fafafa] uppercase tracking-wider text-[10px]">
            <tr>
              <th className="p-4">Return #</th>
              <th className="p-4">Order #</th>
              <th className="p-4">Customer</th>
              <th className="p-4">Reason</th>
              <th className="p-4">Refund</th>
              <th className="p-4">Status</th>
              <th className="p-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f2f2f2]">
            {loading ? (
              Array.from({ length: 6 }).map((_, rIdx) => (
                <tr key={rIdx}>
                  <td className="p-4"><SkeletonBox className="h-3.5 w-24" /></td>
                  <td className="p-4"><SkeletonBox className="h-3.5 w-24" /></td>
                  <td className="p-4"><SkeletonBox className="h-3.5 w-32" /></td>
                  <td className="p-4"><SkeletonBox className="h-3.5 w-36" /></td>
                  <td className="p-4"><SkeletonBox className="h-3.5 w-24" /></td>
                  <td className="p-4"><SkeletonBox className="h-5 w-20 rounded-full" /></td>
                  <td className="p-4 text-right"><SkeletonBox className="h-8 w-44 ml-auto rounded-lg" /></td>
                </tr>
              ))
            ) : (
              paginatedReturns.map((r) => (
                <tr key={r._id} className="hover:bg-[#fafafa]">
                  <td className="p-4 font-bold text-black">{r.returnNumber}</td>
                  <td className="p-4 text-[#222222]">{r.orderNumber}</td>
                  <td className="p-4 text-[#444444]">{r.customerName || r.customerEmail}</td>
                  <td className="p-4 text-[#666666]">{r.reason}</td>
                  <td className="p-4 text-black font-medium">
                    Rs. {r.refundAmount.toLocaleString()}
                  </td>
                  <td className="p-4">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#f4f4f6] border border-[#e5e5e5] text-[#222222] uppercase text-[10px] font-medium">
                      {formatReturnStatus(r.status)}
                    </span>
                  </td>
                  <td className="p-4">
                    <div className="flex flex-col items-end gap-2">
                      <input
                        value={notesById[r._id] || ''}
                        onChange={(e) =>
                          setNotesById((prev) => ({ ...prev, [r._id]: e.target.value }))
                        }
                        placeholder="Optional reply note for email..."
                        className="w-44 bg-white border border-[#e5e5e5] hover:border-black rounded-md px-2.5 py-1 text-[11px] text-black outline-none transition-colors"
                      />
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateReturn(r._id, 'approved', 'initiated')}
                          className="p-1.5 rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 cursor-pointer"
                          title="Approve"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => updateReturn(r._id, 'refunded', 'completed')}
                          className="p-1.5 rounded bg-[#f4f4f6] text-black hover:bg-black hover:text-white border border-[#e5e5e5] cursor-pointer"
                          title="Complete Refund"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => updateReturn(r._id, 'rejected', 'failed')}
                          className="p-1.5 rounded bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 cursor-pointer"
                          title="Reject"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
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
        totalItems={returns.length}
        itemLabel="returns"
        onPageChange={setPage}
        onPageSizeChange={(sz) => {
          setPageSize(sz);
          setPage(1);
        }}
      />
    </div>
  );
}
