'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Bot,
  User as UserIcon,
  CheckCircle,
  AlertTriangle,
  Star,
  Clock,
  Package,
  Ticket,
  ExternalLink,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { notifyStoreSync, subscribeStoreSync } from '@/lib/sync';
import { AdminDetailSkeleton } from '@/components/ui/Skeletons';
import FormattedMessage from '@/components/ui/FormattedMessage';

interface TranscriptMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  intent?: string;
  actionsTaken?: string[];
  sources?: { type: string; title: string; url?: string }[];
}

interface FullSession {
  _id: string;
  sessionId: string;
  primaryIntent?: string;
  resolved?: boolean;
  escalated?: boolean;
  satisfactionRating?: number;
  orderNumberContext?: string;
  guestEmail?: string;
  user?: { _id: string; name: string; email: string; phone?: string };
  relatedTicket?: { _id: string; ticketNumber: string; subject: string; status: string; priority: string };
  messages: TranscriptMessage[];
  totalMessagesCount?: number;
  createdAt: string;
  updatedAt: string;
}

interface RelatedOrderInfo {
  _id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  total: number;
  createdAt: string;
}

function formatIntentLabel(intent?: string): string {
  return (intent || 'general_inquiry')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function AdminAIChatFullContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const filterQuery = (searchParams.get('q') || '').trim();
  const filterIntent = (searchParams.get('intent') || 'all').trim();

  const [session, setSession] = useState<FullSession | null>(null);
  const [relatedOrder, setRelatedOrder] = useState<RelatedOrderInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  const loadSession = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (filterQuery) qs.set('q', filterQuery);
      if (filterIntent !== 'all') qs.set('intent', filterIntent);
      const url = qs.toString()
        ? `/api/ai/chat/${params.id}?${qs.toString()}`
        : `/api/ai/chat/${params.id}`;

      const res = await fetch(url, { cache: 'no-store' });
      const j = await res.json();
      if (j.success && j.data?.session) {
        setSession(j.data.session);
        setRelatedOrder(j.data.relatedOrder || null);
      } else {
        setSession(null);
      }
    } finally {
      setLoading(false);
    }
  }, [params.id, filterQuery, filterIntent]);

  useEffect(() => {
    void loadSession();
    return subscribeStoreSync((topic) => {
      if (topic === 'all' || topic === 'ai' || topic === 'tickets' || topic === 'orders') {
        void loadSession();
      }
    });
  }, [loadSession]);

  const updateStatus = async (payload: { resolved?: boolean; escalated?: boolean }) => {
    if (!session || updating) return;
    setUpdating(true);
    try {
      const res = await fetch(`/api/ai/chat/${session._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const j = await res.json();
      if (j.success && j.data) {
        setSession((prev) => (prev ? { ...prev, ...j.data, messages: prev.messages } : j.data));
        notifyStoreSync('ai');
        toast.success('Conversation status updated');
      } else {
        toast.error(j.error || 'Could not update conversation');
      }
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return <AdminDetailSkeleton />;
  }

  if (!session) {
    return (
      <div className="max-w-5xl mx-auto space-y-4">
        <Link
          href="/admin/ai-dashboard"
          className="text-neutral-500 hover:text-black text-xs inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" /> Back to AI Support Analytics
        </Link>
        <div className="bg-white border border-[#e5e5e5] rounded-2xl p-10 text-center text-sm text-neutral-600">
          AI chat session not found.
        </div>
      </div>
    );
  }

  const customerName = session.user?.name || 'Store Visitor';
  const customerEmail = session.user?.email || session.guestEmail || 'Guest session';
  const activeIntentDisplay =
    filterIntent !== 'all' ? filterIntent : session.primaryIntent;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Top Back Bar & Admin Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin/ai-dashboard"
          className="text-neutral-600 hover:text-black text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" /> Back to AI Support Analytics
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {!session.resolved && (
            <button
              type="button"
              disabled={updating}
              onClick={() => void updateStatus({ resolved: true, escalated: false })}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <CheckCircle className="w-3.5 h-3.5" /> Mark Resolved
            </button>
          )}
          {!session.escalated && (
            <button
              type="button"
              disabled={updating}
              onClick={() => void updateStatus({ escalated: true, resolved: false })}
              className="px-3.5 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <AlertTriangle className="w-3.5 h-3.5" /> Flag Escalated
            </button>
          )}
          {relatedOrder && (
            <Link
              href={`/admin/orders/${relatedOrder._id}`}
              className="px-3.5 py-2 bg-white border border-[#e5e5e5] hover:border-black text-black rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <Package className="w-3.5 h-3.5" /> Order {relatedOrder.orderNumber}
            </Link>
          )}
          {session.relatedTicket && (
            <Link
              href="/admin/tickets"
              className="px-3.5 py-2 bg-white border border-[#e5e5e5] hover:border-black text-black rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <Ticket className="w-3.5 h-3.5" /> Ticket {session.relatedTicket.ticketNumber}
            </Link>
          )}
        </div>
      </div>

      {/* Full-Width Conversation Metadata Header */}
      <div className="bg-white border border-[#e5e5e5] rounded-2xl p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#efefef] pb-4 mb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-black">
                {formatIntentLabel(activeIntentDisplay)}
              </h2>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wide border ${
                  session.escalated
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : session.resolved
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-[#f4f4f6] text-[#444444] border-[#e5e5e5]'
                }`}
              >
                {session.escalated ? 'Escalated' : session.resolved ? 'Resolved' : 'Active'}
              </span>
              {typeof session.satisfactionRating === 'number' && session.satisfactionRating > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[11px] font-semibold">
                  <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                  {session.satisfactionRating} / 5
                </span>
              )}
            </div>
            <p className="text-xs text-[#666666]">Session ID: {session.sessionId}</p>
          </div>

          <div className="text-xs text-[#666666] space-y-1 md:text-right">
            <p className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              Started: {new Date(session.createdAt).toLocaleString()}
            </p>
            <p>Last Updated: {new Date(session.updatedAt).toLocaleString()}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="bg-[#f9f9fb] border border-[#ececec] rounded-xl p-3.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#666666] mb-1">
              Customer
            </p>
            {session.user?._id ? (
              <Link href={`/admin/customers/${session.user._id}`} className="font-semibold text-black hover:underline">
                {customerName}
              </Link>
            ) : (
              <p className="font-semibold text-black">{customerName}</p>
            )}
            <p className="text-[#555555] mt-0.5">{customerEmail}</p>
          </div>

          <div className="bg-[#f9f9fb] border border-[#ececec] rounded-xl p-3.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#666666] mb-1">
              Order Context
            </p>
            {relatedOrder ? (
              <div>
                <Link href={`/admin/orders/${relatedOrder._id}`} className="font-semibold text-black hover:underline">
                  {relatedOrder.orderNumber}
                </Link>
                <p className="text-[#555555] mt-0.5 capitalize">
                  {relatedOrder.status.replace(/_/g, ' ')} · Rs. {relatedOrder.total.toLocaleString()}
                </p>
              </div>
            ) : (
              <p className="text-[#555555]">{session.orderNumberContext || 'None linked'}</p>
            )}
          </div>

          <div className="bg-[#f9f9fb] border border-[#ececec] rounded-xl p-3.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#666666] mb-1">
              Related Chat Messages
            </p>
            <p className="font-semibold text-black">{session.messages?.length || 0} Shown</p>
            <p className="text-[#555555] mt-0.5">
              {filterQuery
                ? `Filtered by "${filterQuery}"`
                : filterIntent !== 'all'
                ? `Filtered by ${formatIntentLabel(filterIntent)}`
                : session.relatedTicket
                ? `Ticket ${session.relatedTicket.ticketNumber}`
                : 'Selected conversation'}
            </p>
          </div>
        </div>
      </div>

      {/* Full-Page Conversation Transcript (Only related chat messages open) */}
      <div className="bg-white border border-[#e5e5e5] rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-[#efefef] pb-3">
          <h3 className="text-black font-semibold text-sm uppercase tracking-[0.06em]">
            Conversation Transcript
          </h3>
          <span className="text-xs text-[#666666]">{session.messages?.length || 0} messages</span>
        </div>

        {session.messages?.length === 0 ? (
          <p className="text-sm text-neutral-500 py-8 text-center">No matching messages in this chat.</p>
        ) : (
          <div className="space-y-4">
            {session.messages.map((m, idx) => {
              const isUser = m.role === 'user';
              return (
                <div
                  key={idx}
                  className={`p-4 sm:p-5 rounded-2xl text-sm ${
                    isUser
                      ? 'bg-black text-white md:ml-16'
                      : 'bg-[#f6f6f8] border border-[#e5e5e5] text-[#222222] md:mr-16'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2 pb-1.5 border-b border-black/10">
                    <span
                      className={`inline-flex items-center gap-1.5 font-bold uppercase text-[11px] tracking-wider ${
                        isUser ? 'text-neutral-300' : 'text-[#555555]'
                      }`}
                    >
                      {isUser ? <UserIcon className="w-3.5 h-3.5" /> : <Bot className="w-3.5 h-3.5" />}
                      {isUser ? customerName : 'ShopAssist AI'}
                    </span>
                    {m.timestamp && (
                      <span className={`text-[11px] ${isUser ? 'text-neutral-400' : 'text-[#777777]'}`}>
                        {new Date(m.timestamp).toLocaleString()}
                      </span>
                    )}
                  </div>

                  <FormattedMessage content={m.content} darkBg={isUser} />

                  {m.actionsTaken && m.actionsTaken.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-3 pt-2.5 border-t border-black/10">
                      {m.actionsTaken.map((act) => (
                        <span
                          key={act}
                          className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                            isUser
                              ? 'bg-white/15 text-emerald-300'
                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          }`}
                        >
                          {act}
                        </span>
                      ))}
                    </div>
                  )}

                  {m.sources && m.sources.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-2.5">
                      {m.sources.map((src, sIdx) => (
                        <a
                          key={sIdx}
                          href={src.url || '#'}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#e5e5e5] hover:border-black text-[11px] text-[#333333] transition-colors"
                        >
                          {src.title} <ExternalLink className="w-3 h-3" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default function AdminAIChatFullPage() {
  return (
    <Suspense fallback={<AdminDetailSkeleton />}>
      <AdminAIChatFullContent />
    </Suspense>
  );
}
