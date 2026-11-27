'use client';

import { useCallback, useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import { notifyStoreSync, subscribeStoreSync } from '@/lib/sync';
import toast from 'react-hot-toast';

export default function AdminTicketsPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [tickets, setTickets] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [selected, setSelected] = useState<any>(null);
  const [reply, setReply] = useState('');

  const load = useCallback(() => {
    fetch('/api/tickets', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => {
        setTickets(j.data || []);
        setSelected((prev: unknown) => prev || j.data?.[0] || null);
      });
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

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-5 bg-white border border-[#e5e5e5] rounded-2xl overflow-hidden shadow-xs">
        <div className="p-4 border-b border-[#efefef] text-black font-semibold text-sm uppercase tracking-[0.06em]">
          Support Tickets ({tickets.length})
        </div>
        <div className="divide-y divide-[#f2f2f2] max-h-[600px] overflow-y-auto">
          {tickets.map((t) => (
            <button
              key={t._id}
              onClick={() => setSelected(t)}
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
          ))}
        </div>
      </div>

      <div className="lg:col-span-7 bg-white border border-[#e5e5e5] rounded-2xl p-6 flex flex-col shadow-xs">
        {selected ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#efefef]">
              <div>
                <h2 className="text-black font-bold">{selected.subject}</h2>
                <p className="text-xs text-[#666666]">
                  {selected.ticketNumber} · Priority: {selected.priority}
                </p>
              </div>
              <select
                value={selected.status}
                onChange={(e) => updateTicket(e.target.value)}
                className="bg-white border border-[#d4d4d4] text-black text-xs rounded-[10px] px-3 py-2 outline-none focus:border-black"
              >
                {['open', 'in_progress', 'waiting_customer', 'resolved', 'closed'].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex-1 py-4 space-y-3 max-h-96 overflow-y-auto">
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {selected.messages.map((m: any, idx: number) => (
                <div
                  key={idx}
                  className={`p-3.5 rounded-xl text-xs whitespace-pre-line ${
                    m.sender === 'admin'
                      ? 'bg-black text-white ml-8'
                      : 'bg-[#f6f6f8] border border-[#e5e5e5] text-[#222222] mr-8'
                  }`}
                >
                  <p
                    className={`font-bold uppercase text-[10px] mb-1 ${
                      m.sender === 'admin' ? 'text-neutral-300' : 'text-[#666666]'
                    }`}
                  >
                    {m.sender}
                  </p>
                  {m.content}
                </div>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (reply.trim()) updateTicket('in_progress', reply);
              }}
              className="flex gap-2 pt-3 border-t border-[#efefef]"
            >
              <input
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder="Write reply to customer..."
                className="flex-1 bg-white border border-[#d4d4d4] rounded-[10px] px-4 py-2.5 text-sm text-black outline-none focus:border-black"
              />
              <button
                type="submit"
                className="bg-black hover:bg-neutral-800 text-white px-5 py-2 rounded-[10px] text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" /> Reply
              </button>
            </form>
          </>
        ) : (
          <p className="text-neutral-500 text-sm">Select a ticket to inspect and respond.</p>
        )}
      </div>
    </div>
  );
}
