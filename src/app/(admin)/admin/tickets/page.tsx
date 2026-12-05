'use client';

import { useCallback, useEffect, useState } from 'react';
import { Send, ArrowLeft } from 'lucide-react';
import { notifyStoreSync, subscribeStoreSync } from '@/lib/sync';
import AdminPagination from '@/components/admin/AdminPagination';
import { SkeletonBox } from '@/components/ui/Skeletons';
import FormattedMessage from '@/components/ui/FormattedMessage';
import toast from 'react-hot-toast';

export default function AdminTicketsPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [tickets, setTickets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [selected, setSelected] = useState<any>(null);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [reply, setReply] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const load = useCallback(() => {
    fetch('/api/tickets', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => {
        setTickets(j.data || []);
        setSelected((prev: unknown) => prev || j.data?.[0] || null);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
    return subscribeStoreSync((topic) => {
      if (topic === 'all' || topic === 'tickets') load();
    });
  }, [load]);

  const updateTicket = async (status: string, replyMessage?: string) => {
    if (!selected) return;
    const res = await fetch(`/api/tickets/${selected._id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, replyMessage }),
    });
    const j = await res.json();
    if (j.success) {
      setSelected(j.data);
      setReply('');
      notifyStoreSync('tickets');
      if (j.emailStatus?.status === 'sent') {
        toast.success('Reply saved & emailed to customer mailbox!');
      } else if (j.emailStatus?.status === 'failed') {
        toast.error(`Reply saved, email failed: ${j.emailStatus.error || 'Check SMTP config'}`);
      } else if (j.emailStatus?.status === 'simulated') {
        toast('Reply saved & logged (add SMTP User email in Settings/.env.local to deliver to inbox)');
      } else {
        toast.success('Ticket updated');
      }
      load();
    }
  };

  const totalPages = Math.max(1, Math.ceil(tickets.length / Math.max(1, pageSize)));
  const currentPage = Math.min(page, totalPages);
  const paginatedTickets = tickets.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div
        className={`${
          mobileDetailOpen ? 'hidden lg:flex' : 'flex'
        } lg:col-span-5 bg-white border border-[#e5e5e5] rounded-2xl overflow-hidden shadow-xs flex-col`}
      >
        <div className="p-4 border-b border-[#efefef] text-black font-semibold text-sm uppercase tracking-[0.06em]">
          Support Tickets ({tickets.length})
        </div>
        <div className="divide-y divide-[#f2f2f2] flex-1 max-h-[70vh] lg:max-h-[600px] overflow-y-auto">
          {loading ? (
            <div className="p-4 space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="space-y-2 py-2">
                  <div className="flex justify-between">
                    <SkeletonBox className="h-3.5 w-24" />
                    <SkeletonBox className="h-4 w-16 rounded-full" />
                  </div>
                  <SkeletonBox className="h-4 w-3/4" />
                  <SkeletonBox className="h-3 w-40" />
                </div>
              ))}
            </div>
          ) : paginatedTickets.length === 0 ? (
            <p className="p-6 text-xs text-neutral-500">No support tickets found.</p>
          ) : (
            paginatedTickets.map((t) => (
              <button
                key={t._id}
                type="button"
                onClick={() => {
                  setSelected(t);
                  setMobileDetailOpen(true);
                }}
                className={`w-full text-left p-4 hover:bg-[#fafafa] transition cursor-pointer ${
                  selected?._id === t._id ? 'bg-[#f4f4f6] border-l-2 border-black' : ''
                }`}
              >
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-bold text-black">{t.ticketNumber}</span>
                  <span className="uppercase text-[10px] px-2 py-0.5 rounded-full bg-white border border-[#e5e5e5] text-[#444444]">
                    {t.status}
                  </span>
                </div>
                <p className="text-sm font-medium text-black truncate">{t.subject}</p>
                <p className="text-xs text-[#666666] mt-0.5">{t.guestEmail || t.user?.email}</p>
              </button>
            ))
          )}
        </div>

        <AdminPagination
          page={currentPage}
          pageSize={pageSize}
          totalItems={tickets.length}
          itemLabel="tickets"
          compact
          onPageChange={setPage}
          onPageSizeChange={(sz) => {
            setPageSize(sz);
            setPage(1);
          }}
        />
      </div>

      <div
        className={`${
          mobileDetailOpen ? 'flex' : 'hidden lg:flex'
        } lg:col-span-7 bg-white border border-[#e5e5e5] rounded-2xl p-4 sm:p-6 flex-col shadow-xs min-w-0`}
      >
        {selected ? (
          <>
            <button
              type="button"
              onClick={() => setMobileDetailOpen(false)}
              className="lg:hidden inline-flex items-center gap-1.5 text-xs font-semibold text-black mb-4 self-start px-3 py-1.5 rounded-[8px] border border-[#e5e5e5] hover:border-black cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Tickets
            </button>
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#efefef]">
              <div className="min-w-0 flex-1">
                <h2 className="text-black font-bold break-words">{selected.subject}</h2>
                <p className="text-xs text-[#666666]">
                  {selected.ticketNumber} · Priority: {selected.priority}
                </p>
              </div>
              <select
                value={selected.status}
                onChange={(e) => updateTicket(e.target.value)}
                className="bg-white border border-[#e5e5e5] hover:border-black text-black text-xs rounded-[10px] px-3 py-2 outline-none transition-colors"
              >
                {['open', 'in_progress', 'waiting_customer', 'resolved', 'closed'].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex-1 py-4 space-y-3 max-h-[460px] overflow-y-auto pr-1">
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {selected.messages.map((m: any, idx: number) => {
                const isAdmin = m.sender === 'admin';
                return (
                  <div
                    key={idx}
                    className={`p-3.5 sm:p-4 rounded-2xl text-xs shadow-2xs ${
                      isAdmin
                        ? 'bg-black text-white ml-4 sm:ml-8'
                        : 'bg-[#f6f6f8] border border-[#e5e5e5] text-[#222222] mr-4 sm:mr-8'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2 pb-1.5 border-b border-black/10">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full font-bold uppercase text-[10px] tracking-wider ${
                          isAdmin
                            ? 'bg-white/15 text-neutral-100'
                            : 'bg-white border border-[#e5e5e5] text-[#444444]'
                        }`}
                      >
                        {isAdmin ? 'Admin Reply' : m.sender === 'ai' ? 'AI Summary' : 'Customer'}
                      </span>
                      {m.timestamp && (
                        <span className={`text-[10px] ${isAdmin ? 'text-neutral-300' : 'text-[#777777]'}`}>
                          {new Date(m.timestamp).toLocaleString()}
                        </span>
                      )}
                    </div>
                    <FormattedMessage content={m.content} darkBg={isAdmin} />
                  </div>
                );
              })}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (reply.trim()) updateTicket('in_progress', reply);
              }}
              className="flex flex-col sm:flex-row gap-2 pt-3 border-t border-[#efefef]"
            >
              <input
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder="Write reply to customer..."
                className="flex-1 min-w-0 bg-white border border-[#e5e5e5] hover:border-black rounded-[10px] px-4 py-2.5 text-sm text-black outline-none transition-colors"
              />
              <button
                type="submit"
                className="bg-black hover:bg-neutral-800 text-white px-5 py-2.5 rounded-[10px] text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                <Send className="w-3.5 h-3.5" /> Reply
              </button>
            </form>
          </>
        ) : loading ? (
          <div className="space-y-4">
            <SkeletonBox className="h-6 w-2/3" />
            <SkeletonBox className="h-4 w-40" />
            <div className="space-y-3 pt-4">
              <SkeletonBox className="h-20 w-4/5 rounded-xl" />
              <SkeletonBox className="h-20 w-4/5 ml-auto rounded-xl" />
              <SkeletonBox className="h-16 w-3/4 rounded-xl" />
            </div>
          </div>
        ) : (
          <p className="text-neutral-500 text-sm">Select a ticket to inspect and respond.</p>
        )}
      </div>
    </div>
  );
}
