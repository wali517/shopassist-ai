'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Bot,
  CheckCircle,
  AlertTriangle,
  Star,
  MessageSquare,
  Search,
  X,
  Filter,
  ChevronRight,
  Clock,
  Loader2,
  Package,
} from 'lucide-react';
import { subscribeStoreSync } from '@/lib/sync';

interface SessionMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  intent?: string;
  actionsTaken?: string[];
}

interface SessionItem {
  _id: string;
  sessionId: string;
  primaryIntent?: string;
  resolved?: boolean;
  escalated?: boolean;
  satisfactionRating?: number;
  orderNumberContext?: string;
  guestEmail?: string;
  user?: { _id: string; name: string; email: string };
  relatedTicket?: { _id: string; ticketNumber: string; status: string };
  messages: SessionMessage[];
  createdAt: string;
  updatedAt: string;
}

interface AnalyticsStats {
  totalConversations: number;
  resolvedConversations: number;
  escalatedConversations: number;
  resolutionRate: number;
  avgSatisfaction: number;
  intentBreakdown: { intent: string; count: number }[];
}

interface PaginationInfo {
  page: number;
  limit: number;
  totalMatching: number;
  totalPages: number;
  hasMore: boolean;
}

const PAGE_SIZE = 10;

function formatIntentLabel(intent?: string): string {
  return (intent || 'general_inquiry')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function findMatchingPreview(
  session: SessionItem,
  activeQuery: string,
  selectedIntent: string
): string {
  const msgs = session.messages || [];
  const q = activeQuery.trim();
  if (q) {
    const qClean = q.replace(/\s+/g, ' ');
    const escaped = escapeRegExp(qClean).replace(/\s+/g, '\\s+');
    const startsWord = /^[a-zA-Z0-9]/.test(qClean);
    const endsWord = /[a-zA-Z0-9]$/.test(qClean);
    const re = new RegExp(
      `${startsWord ? '(?:^|[^a-zA-Z0-9])' : ''}${escaped}${endsWord ? '(?=$|[^a-zA-Z0-9])' : ''}`,
      'i'
    );
    const matched = msgs.find((m) => re.test(m.content || ''));
    if (matched) return matched.content;
  }
  if (selectedIntent !== 'all') {
    for (let i = 0; i < msgs.length; i++) {
      if (msgs[i].role === 'assistant' && msgs[i].intent === selectedIntent) {
        return msgs[i - 1]?.role === 'user' ? msgs[i - 1].content : msgs[i].content;
      }
    }
  }
  const firstUser = msgs.find((m) => m.role === 'user')?.content;
  const lastMsg = msgs[msgs.length - 1]?.content;
  return firstUser || lastMsg || session.sessionId;
}

function AdminAIDashboardContent() {
  const searchParams = useSearchParams();
  const initialStatus = searchParams.get('status') || 'all';
  const initialIntent = searchParams.get('intent') || 'all';
  const initialQuery = searchParams.get('q') || '';

  const [stats, setStats] = useState<AnalyticsStats | null>(null);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [pagination, setPagination] = useState<PaginationInfo>({
    page: 1,
    limit: PAGE_SIZE,
    totalMatching: 0,
    totalPages: 1,
    hasMore: false,
  });

  const [searchInput, setSearchInput] = useState(initialQuery);
  const [activeQuery, setActiveQuery] = useState(initialQuery);
  const [selectedIntent, setSelectedIntent] = useState(initialIntent);
  const [statusFilter, setStatusFilter] = useState(initialStatus);

  const [initialLoading, setInitialLoading] = useState(true);
  const [loadingList, setLoadingList] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const requestSeqRef = useRef(0);

  // Sync debounced typing into exact full-match query
  useEffect(() => {
    const timer = setTimeout(() => {
      setActiveQuery(searchInput.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchSessionsPage = useCallback(
    async (pageNum: number, append: boolean) => {
      const seq = ++requestSeqRef.current;
      if (append) {
        setLoadingMore(true);
      } else {
        setLoadingList(true);
      }

      try {
        const qs = new URLSearchParams({
          page: String(pageNum),
          limit: String(PAGE_SIZE),
          intent: selectedIntent,
          status: statusFilter,
        });
        if (activeQuery) qs.set('q', activeQuery);

        const res = await fetch(`/api/ai/chat?${qs.toString()}`, { cache: 'no-store' });
        const j = await res.json();
        if (seq !== requestSeqRef.current) return;

        if (j.success && j.data) {
          setStats(j.data.stats);
          setPagination(j.data.pagination);
          const incoming: SessionItem[] = j.data.sessions || [];
          setSessions((prev) => {
            if (!append) return incoming;
            const seen = new Set(prev.map((s) => s._id));
            return [...prev, ...incoming.filter((s) => !seen.has(s._id))];
          });
        }
      } finally {
        if (seq === requestSeqRef.current) {
          setInitialLoading(false);
          setLoadingList(false);
          setLoadingMore(false);
        }
      }
    },
    [selectedIntent, statusFilter, activeQuery]
  );

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void fetchSessionsPage(1, false);
    });
    return () => {
      active = false;
    };
  }, [fetchSessionsPage]);

  useEffect(() => {
    return subscribeStoreSync((topic) => {
      if (topic === 'all' || topic === 'ai' || topic === 'tickets' || topic === 'returns') {
        void fetchSessionsPage(1, false);
      }
    });
  }, [fetchSessionsPage]);

  // Infinite scroll trigger as the admin scrolls down the page
  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !pagination.hasMore || loadingMore || loadingList) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && pagination.hasMore && !loadingMore && !loadingList) {
          void fetchSessionsPage(pagination.page + 1, true);
        }
      },
      { root: null, rootMargin: '140px', threshold: 0.05 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [pagination.hasMore, pagination.page, loadingMore, loadingList, fetchSessionsPage]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveQuery(searchInput.trim());
  };

  const resetAllFilters = () => {
    setSearchInput('');
    setActiveQuery('');
    setSelectedIntent('all');
    setStatusFilter('all');
  };

  if (initialLoading && !stats) {
    return <div className="p-8 text-neutral-500 text-sm">Loading AI support conversations...</div>;
  }

  const kpiCards = [
    {
      key: 'all',
      label: 'Total Conversations',
      value: stats?.totalConversations ?? 0,
      icon: MessageSquare,
      color: 'text-black',
      active: statusFilter === 'all' && selectedIntent === 'all' && !activeQuery,
      onClick: () => {
        setStatusFilter('all');
        setSelectedIntent('all');
      },
    },
    {
      key: 'resolved',
      label: 'Resolved by AI',
      value: stats?.resolvedConversations ?? 0,
      icon: CheckCircle,
      color: 'text-emerald-600',
      active: statusFilter === 'resolved',
      onClick: () => setStatusFilter((prev) => (prev === 'resolved' ? 'all' : 'resolved')),
    },
    {
      key: 'escalated',
      label: 'Escalated to Human',
      value: stats?.escalatedConversations ?? 0,
      icon: AlertTriangle,
      color: 'text-amber-600',
      active: statusFilter === 'escalated',
      onClick: () => setStatusFilter((prev) => (prev === 'escalated' ? 'all' : 'escalated')),
    },
    {
      key: 'rate',
      label: 'AI Resolution Rate',
      value: `${stats?.resolutionRate ?? 0}%`,
      icon: Bot,
      color: 'text-black',
      active: false,
      onClick: () => setStatusFilter('resolved'),
    },
    {
      key: 'rated',
      label: 'Customer Satisfaction',
      value: `${stats?.avgSatisfaction ?? 0} / 5`,
      icon: Star,
      color: 'text-amber-500',
      active: statusFilter === 'rated',
      onClick: () => setStatusFilter((prev) => (prev === 'rated' ? 'all' : 'rated')),
    },
  ];

  const hasActiveFilters =
    Boolean(activeQuery) || selectedIntent !== 'all' || statusFilter !== 'all';

  return (
    <div className="space-y-6">
      {/* Clickable KPI Cards (subtle default border, dark border only on hover) */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {kpiCards.map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={c.onClick}
            className="text-left bg-white border border-[#e5e5e5] hover:border-black rounded-2xl p-4 shadow-xs transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between mb-2">
              <c.icon className={`w-5 h-5 ${c.color}`} />
              {c.active && c.key !== 'all' ? (
                <span className="px-2 py-0.5 rounded-full bg-neutral-100 text-[10px] font-semibold text-neutral-800 uppercase tracking-wider">
                  Filtered
                </span>
              ) : (
                <span className="text-[10px] font-medium uppercase tracking-wider text-neutral-400">
                  Open
                </span>
              )}
            </div>
            <div className="text-xl font-bold text-black">{c.value}</div>
            <div className="text-xs text-[#666666] mt-0.5">{c.label}</div>
          </button>
        ))}
      </div>

      {/* Search Bar (Full Match) + Customer Intent Dropdown */}
      <div className="bg-white border border-[#e5e5e5] hover:border-black rounded-2xl p-4 sm:p-5 shadow-xs space-y-3 transition-colors">
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center">
          <form onSubmit={handleSearchSubmit} className="flex-1 flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search exact word or phrase (message, order #, email, session)..."
                aria-label="Search AI chats with exact match"
                className="w-full bg-[#f9f9fb] border border-[#e5e5e5] hover:border-black rounded-xl pl-10 pr-9 py-2.5 text-xs sm:text-sm text-black outline-none transition-colors"
              />
              {searchInput && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setSearchInput('');
                    setActiveQuery('');
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-black cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="px-4 py-2.5 bg-black hover:bg-neutral-800 text-white rounded-xl text-xs font-semibold uppercase tracking-wider shrink-0 cursor-pointer transition-colors"
            >
              Search
            </button>
          </form>

          {/* Customer Intent Dropdown placed in front of Search Bar */}
          <div className="relative md:w-72 shrink-0">
            <Filter className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              aria-label="Filter by customer intent"
              value={selectedIntent}
              onChange={(e) => setSelectedIntent(e.target.value)}
              className="w-full bg-[#f9f9fb] border border-[#e5e5e5] hover:border-black rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm font-medium text-black outline-none cursor-pointer transition-colors"
            >
              <option value="all">
                All Customer Intents ({stats?.totalConversations ?? 0})
              </option>
              {(stats?.intentBreakdown || []).map((item) => (
                <option key={item.intent} value={item.intent}>
                  {formatIntentLabel(item.intent)} ({item.count})
                </option>
              ))}
            </select>
          </div>
        </div>

        {hasActiveFilters && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-neutral-600">
              <span className="font-medium text-black">
                Full match results: {pagination.totalMatching}
              </span>
              {activeQuery && (
                <span className="px-2.5 py-0.5 rounded-full bg-[#f4f4f6] border border-[#e5e5e5] text-black">
                  Query: &ldquo;{activeQuery}&rdquo;
                </span>
              )}
              {selectedIntent !== 'all' && (
                <span className="px-2.5 py-0.5 rounded-full bg-[#f4f4f6] border border-[#e5e5e5] text-black">
                  Intent: {formatIntentLabel(selectedIntent)}
                </span>
              )}
              {statusFilter !== 'all' && (
                <span className="px-2.5 py-0.5 rounded-full bg-[#f4f4f6] border border-[#e5e5e5] text-black capitalize">
                  Status: {statusFilter}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={resetAllFilters}
              className="text-xs font-semibold text-black hover:underline cursor-pointer"
            >
              Clear All Filters
            </button>
          </div>
        )}
      </div>

      {/* Scroll-Loaded Clickable Chat Sessions (Only clicked related chat opens on full page) */}
      <div className="bg-white border border-[#e5e5e5] rounded-2xl overflow-hidden shadow-xs">
        <div className="px-5 py-4 border-b border-[#efefef] flex items-center justify-between flex-wrap gap-2">
          <div>
            <h3 className="text-black font-semibold text-sm uppercase tracking-[0.06em]">
              AI Chat Conversations
            </h3>
            <p className="text-xs text-[#666666] mt-0.5">
              Click any conversation to open only that chat on a full page
            </p>
          </div>
          <span className="text-xs font-medium text-[#555555]">
            Showing {sessions.length} of {pagination.totalMatching}
          </span>
        </div>

        {loadingList && sessions.length === 0 ? (
          <div className="p-10 text-center text-sm text-neutral-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading matching conversations...
          </div>
        ) : sessions.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <MessageSquare className="w-8 h-8 text-neutral-300 mx-auto" />
            <p className="text-sm font-medium text-black">
              No conversations found with full match
            </p>
            <p className="text-xs text-[#666666]">
              {activeQuery
                ? `No AI chats exactly matched "${activeQuery}".`
                : 'Try changing your selected Customer Intent or status filter.'}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="mt-2 inline-flex items-center px-4 py-2 bg-black text-white rounded-xl text-xs font-semibold cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <div className="p-4 space-y-2.5">
            {sessions.map((s) => {
              const previewText = findMatchingPreview(s, activeQuery, selectedIntent);
              const customerLabel =
                s.user?.name ||
                s.user?.email ||
                s.guestEmail ||
                `Visitor (${s.sessionId.slice(-6)})`;

              const linkParams = new URLSearchParams();
              if (activeQuery) linkParams.set('q', activeQuery);
              if (selectedIntent !== 'all') linkParams.set('intent', selectedIntent);
              const detailHref = linkParams.toString()
                ? `/admin/ai-dashboard/${s._id}?${linkParams.toString()}`
                : `/admin/ai-dashboard/${s._id}`;

              return (
                <Link
                  key={s._id}
                  href={detailHref}
                  className="block p-4 rounded-xl bg-white border border-[#e5e5e5] hover:border-black transition-colors group"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-xs sm:text-sm text-black">
                        {formatIntentLabel(
                          selectedIntent !== 'all' ? selectedIntent : s.primaryIntent
                        )}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide border ${s.escalated
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : s.resolved
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-[#f4f4f6] text-[#444444] border-[#e5e5e5]'
                          }`}
                      >
                        {s.escalated ? 'Escalated' : s.resolved ? 'Resolved' : 'Active'}
                      </span>
                      {s.orderNumberContext && (
                        <span className="px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-800 text-[10px] font-medium inline-flex items-center gap-1">
                          <Package className="w-3 h-3" /> {s.orderNumberContext}
                        </span>
                      )}
                      {s.relatedTicket?.ticketNumber && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-medium">
                          {s.relatedTicket.ticketNumber}
                        </span>
                      )}
                      {typeof s.satisfactionRating === 'number' && s.satisfactionRating > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-amber-600">
                          <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                          {s.satisfactionRating}/5
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 text-[11px] text-[#666666] shrink-0">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(s.updatedAt || s.createdAt).toLocaleString()}
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-black group-hover:translate-x-0.5 transition-transform">
                        Open Full Chat <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>

                  <p className="text-xs font-medium text-black mb-1 line-clamp-1">
                    {previewText}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#666666]">
                    <span>Customer: {customerLabel}</span>
                    <span>{s.messages?.length || 0} messages</span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        {/* Load-on-Scroll Sentinel & Manual Fallback */}
        <div ref={sentinelRef} className="p-4 border-t border-[#f2f2f2] bg-[#fafafa] text-center">
          {loadingMore ? (
            <span className="inline-flex items-center gap-2 text-xs text-neutral-600">
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading more conversations...
            </span>
          ) : pagination.hasMore ? (
            <button
              type="button"
              onClick={() => void fetchSessionsPage(pagination.page + 1, true)}
              className="px-4 py-2 bg-white border border-[#e5e5e5] hover:border-black rounded-xl text-xs font-semibold text-black cursor-pointer transition-colors"
            >
              Scroll down or click to load more ({pagination.totalMatching - sessions.length} remaining)
            </button>
          ) : (
            sessions.length > 0 && (
              <span className="text-[11px] text-[#666666]">
                All {pagination.totalMatching} matching conversations loaded
              </span>
            )
          )}
        </div>
      </div>
    </div>
  );
}

export default function AdminAIDashboardPage() {
  return (
    <Suspense fallback={<div className="p-8 text-neutral-500 text-sm">Loading AI analytics...</div>}>
      <AdminAIDashboardContent />
    </Suspense>
  );
}
