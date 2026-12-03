'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  MessageCircle,
  X,
  Send,
  Bot,
  Package,
  RotateCcw,
  ExternalLink,
  Star,
  AlertTriangle,
  Sparkles,
  Trash2,
} from 'lucide-react';
import SafeImage from '@/components/ui/SafeImage';
import FormattedMessage from '@/components/ui/FormattedMessage';
import { useStoreData } from '@/components/providers/Providers';
import { notifyStoreSync } from '@/lib/sync';
import type { AIOrderSummary, AIProductCard, AIReturnSummary, AISource } from '@/lib/ai';

interface ChatItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  failedText?: string;
  sources?: AISource[];
  orderData?: AIOrderSummary;
  returnData?: AIReturnSummary;
  suggestedProducts?: AIProductCard[];
  ticketNumber?: string;
  followUpSuggestions?: string[];
  timestamp: string;
}

function createClientId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

function currentClockLabel(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function ChatBot() {
  const pathname = usePathname();
  const { settings, storefront } = useStoreData();
  const currentProductSlug = pathname?.startsWith('/products/')
    ? pathname.replace('/products/', '').split('/')[0]
    : undefined;
  const [isOpen, setIsOpen] = useState(false);
  const [sessionId, setSessionId] = useState<string>('chat_initial');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [rating, setRating] = useState<number>(0);

  const quickActions = useMemo(
    () => storefront?.chatbotQuickActions || [],
    [storefront?.chatbotQuickActions]
  );
  const defaultGreeting =
    storefront?.chatbotGreeting ||
    `Welcome to ${settings.storeName}. Ask me about collections, fabrics, pricing, orders, returns, or anything else on your mind!`;

  const [messages, setMessages] = useState<ChatItem[]>([]);

  useEffect(() => {
    if (messages.length === 0 && storefront) {
      Promise.resolve().then(() => {
        setMessages([
          {
            id: 'welcome',
            role: 'assistant',
            content: storefront.chatbotGreeting || defaultGreeting,
            followUpSuggestions: quickActions.map((a) => a.prompt),
            timestamp: 'Online',
          },
        ]);
      });
    }
  }, [storefront, defaultGreeting, quickActions, messages.length]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inFlightRef = useRef(false);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, loading, isOpen]);

  const sendMessage = async (textToSend?: string, options?: { skipUserEcho?: boolean; replaceMsgId?: string }) => {
    const text = (textToSend ?? input).trim();
    if (!text || loading || inFlightRef.current) return;
    inFlightRef.current = true;

    const activeSessionId = sessionId === 'chat_initial' ? createClientId('chat') : sessionId;
    if (sessionId === 'chat_initial') setSessionId(activeSessionId);

    if (!options?.skipUserEcho) {
      const userMsg: ChatItem = {
        id: createClientId('u'),
        role: 'user',
        content: text,
        timestamp: currentClockLabel(),
      };
      setMessages((prev) => [...prev, userMsg]);
      if (!textToSend) setInput('');
    } else if (options?.replaceMsgId) {
      setMessages((prev) => prev.filter((item) => item.id !== options.replaceMsgId));
    }
    setLoading(true);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          sessionId: activeSessionId,
          currentProductSlug,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setMessages((prev) => [
          ...prev,
          {
            id: createClientId('err'),
            role: 'assistant',
            content: typeof json.error === 'string' && res.status < 500
              ? json.error
              : 'Unable to process that request right now. Please try again.',
            failedText: text,
            timestamp: currentClockLabel(),
          },
        ]);
        return;
      }

      if (json.sessionId) setSessionId(json.sessionId);
      if (json.ticketNumber) notifyStoreSync('tickets');
      if (json.returnData) notifyStoreSync('returns');
      if (json.orderData) notifyStoreSync('orders');
      notifyStoreSync('ai');

      const botMsg: ChatItem = {
        id: createClientId('a'),
        role: 'assistant',
        content:
          typeof json.reply === 'string'
            ? json.reply
            : json.orderData || json.returnData
              ? ''
              : 'Unable to process that request right now. Please try again.',
        sources: json.sources,
        orderData: json.orderData,
        returnData: json.returnData,
        suggestedProducts: json.suggestedProducts,
        ticketNumber: json.ticketNumber,
        followUpSuggestions: json.followUpSuggestions,
        timestamp: currentClockLabel(),
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: createClientId('err'),
          role: 'assistant',
          content: 'Connection issue reaching ShopAssist AI. Please try again.',
          failedText: text,
          timestamp: currentClockLabel(),
        },
      ]);
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  };

  const sendMessageRef = useRef(sendMessage);
  useEffect(() => {
    sendMessageRef.current = sendMessage;
  });

  useEffect(() => {
    const handleOpenChat = (event: Event) => {
      const customEvent = event as CustomEvent<{ prompt?: string }>;
      const prompt = customEvent.detail?.prompt?.trim();
      setIsOpen(true);
      if (prompt) {
        void sendMessageRef.current(prompt);
      }
    };
    window.addEventListener('shopassist:open-chat', handleOpenChat);
    return () => window.removeEventListener('shopassist:open-chat', handleOpenChat);
  }, []);

  const handleRate = async (stars: number) => {
    setRating(stars);
    try {
      await fetch('/api/ai/chat', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, satisfactionRating: stars, resolved: true }),
      });
      notifyStoreSync('ai');
    } catch {
      // ignore
    }
  };

  const resetChat = () => {
    setSessionId(createClientId('chat'));
    setRating(0);
    setMessages([
      {
        id: 'welcome-reset',
        role: 'assistant',
        content: defaultGreeting,
        followUpSuggestions: quickActions.map((a) => a.prompt),
        timestamp: currentClockLabel(),
      },
    ]);
  };

  if (!settings.aiEnabled) {
    return null;
  }

  return (
    <>
      {/* Floating Launcher Button (compact corner pill clear of hero copy & footer bar) */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          aria-label={`Open ${settings.aiBotName} Support`}
          className="fixed bottom-4 right-4 sm:bottom-12 md:right-6 z-[65] bg-[#222222] hover:bg-black text-white w-11 h-11 sm:w-auto sm:h-auto sm:px-4 sm:py-2.5 rounded-full shadow-2xl flex items-center justify-center sm:gap-2 transition-all hover:scale-105 cursor-pointer"
        >
          <MessageCircle size={19} />
          <span className="text-xs font-semibold uppercase tracking-wider hidden sm:inline">
            {settings.aiBotName}
          </span>
        </button>
      )}

      {/* Chat Drawer */}
      {isOpen && (
        <div className="fixed bottom-4 right-4 z-[75] w-[calc(100vw-2rem)] sm:w-[430px] h-[min(640px,85vh)] bg-white border border-[#e5e5e5] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
          {/* Header */}
          <div className="bg-black text-white px-4 py-3.5 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center">
                <Bot size={18} />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.12em]">{settings.aiBotName}</p>
                <p className="text-[10px] text-gray-300 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" /> AI Support Agent
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={resetChat}
                title="Clear conversation"
                className="p-1.5 hover:bg-white/10 rounded-lg text-gray-300 hover:text-white"
              >
                <Trash2 size={15} />
              </button>
              <button
                onClick={() => setIsOpen(false)}
                aria-label="Close chat"
                className="p-1.5 hover:bg-white/10 rounded-lg text-gray-300 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Live MongoDB Quick Topics */}
          {quickActions.length > 0 && (
            <div className="bg-[#f6f6f8] border-b border-[#e5e5e5] px-3 py-2 flex gap-1.5 overflow-x-auto scrollbar-hide shrink-0">
              {quickActions.map((chip) => (
                <button
                  key={chip.label}
                  onClick={() => sendMessage(chip.prompt)}
                  className="px-2.5 py-1 rounded-full bg-white border border-gray-300 text-[10px] font-semibold text-[#222222] hover:border-black whitespace-nowrap cursor-pointer"
                >
                  {chip.label}
                </button>
              ))}
            </div>
          )}

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4 bg-white">
            {messages.map((m) => (
              <div key={m.id} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[#222222] text-white rounded-br-sm'
                      : 'bg-[#f6f6f8] text-[#222222] border border-[#e5e5e5] rounded-bl-sm'
                  }`}
                >
                  {m.content.trim() && (
                    <FormattedMessage content={m.content} darkBg={m.role === 'user'} />
                  )}

                  {m.failedText && (
                    <button
                      type="button"
                      onClick={() => void sendMessage(m.failedText, { skipUserEcho: true, replaceMsgId: m.id })}
                      className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-black text-white hover:opacity-85 transition"
                    >
                      <RotateCcw size={11} /> Retry
                    </button>
                  )}

                  {/* Order Card */}
                  {m.orderData && (
                    <div
                      className={`${m.content.trim() ? 'mt-3 ' : ''}bg-white border border-gray-200 rounded-xl p-3 text-xs space-y-1.5`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold flex items-center gap-1.5 text-black">
                          <Package size={13} /> {m.orderData.orderNumber}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            m.orderData.isDelayed ? 'bg-amber-100 text-amber-800' : 'bg-gray-100 text-black'
                          }`}
                        >
                          {m.orderData.isDelayed ? 'Delayed' : m.orderData.status}
                        </span>
                      </div>
                      <p className="text-gray-600">
                        Order Date: <strong className="text-black">{m.orderData.orderDate}</strong> · Payment:{' '}
                        <strong className="text-black uppercase">{m.orderData.paymentStatus}</strong>
                      </p>
                      {m.orderData.paymentStatus === 'refunded' && (
                        <p className="text-emerald-700">
                          Refunded:{' '}
                          <strong>
                            ${(m.orderData.refundAmount || m.orderData.total).toLocaleString()}
                          </strong>
                        </p>
                      )}
                      {m.orderData.items?.length > 0 && (
                        <div className="text-gray-600 border-t border-gray-100 pt-1.5 space-y-0.5">
                          {m.orderData.items.map((it, idx) => (
                            <p key={idx} className="leading-snug">
                              • {it.name} {it.size ? `(${it.size})` : ''} × {it.quantity} —{' '}
                              <strong className="text-black whitespace-nowrap">
                                ${(it.price * it.quantity).toLocaleString()}
                              </strong>
                            </p>
                          ))}
                        </div>
                      )}
                      {!['cancelled', 'refunded'].includes(m.orderData.status) && (
                        <>
                          <p className="text-gray-600">
                            Courier: <strong className="text-black">{m.orderData.carrier || 'UPS Express'}</strong> ·{' '}
                            <strong className="text-black">{m.orderData.trackingNumber || 'Pending'}</strong>
                          </p>
                          <p className="text-gray-600">
                            Expected Delivery: <strong className="text-black">{m.orderData.estimatedDelivery || '3-5 days'}</strong>
                          </p>
                        </>
                      )}
                      <Link
                        href={`/track-order?order=${m.orderData.orderNumber}`}
                        onClick={() => setIsOpen(false)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold underline text-black pt-1"
                      >
                        Open Live Tracking <ExternalLink size={11} />
                      </Link>
                    </div>
                  )}

                  {/* Return Confirmation Card */}
                  {m.returnData && (
                    <div
                      className={`mt-3 bg-white border rounded-xl p-3 text-xs space-y-1 ${
                        m.returnData.status === 'pending' ? 'border-amber-200' : 'border-emerald-200'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`font-bold flex items-center gap-1.5 ${
                            m.returnData.status === 'pending' ? 'text-amber-800' : 'text-emerald-800'
                          }`}
                        >
                          <RotateCcw size={13} /> {m.returnData.returnNumber}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            m.returnData.status === 'pending'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {m.returnData.status === 'pending' ? 'Pending Approval' : m.returnData.status}
                        </span>
                      </div>
                      <p className="text-gray-600">
                        Refund Status:{' '}
                        <strong
                          className={
                            m.returnData.status === 'pending' ? 'text-amber-800' : 'text-black'
                          }
                        >
                          {m.returnData.status === 'refunded'
                            ? 'Refunded'
                            : m.returnData.status === 'rejected'
                              ? 'Reject'
                              : m.returnData.status === 'approved'
                                ? 'Approved'
                                : m.returnData.status === 'pending'
                                  ? 'Awaiting Admin Approval'
                                  : m.returnData.status}
                        </strong>
                      </p>
                      <p className="text-gray-600">
                        Amount: <strong className="text-black">${m.returnData.refundAmount.toLocaleString()}</strong>
                      </p>
                    </div>
                  )}

                  {/* Support Ticket Escalation Card */}
                  {m.ticketNumber && (
                    <div className="mt-3 bg-white border border-amber-200 rounded-xl p-3 text-xs">
                      <p className="font-bold text-amber-800 flex items-center gap-1.5">
                        <AlertTriangle size={13} /> Ticket {m.ticketNumber} Created
                      </p>
                      <p className="text-gray-600 mt-1">Conversation summary forwarded to human support desk.</p>
                    </div>
                  )}

                  {/* Product Recommendations */}
                  {m.suggestedProducts && m.suggestedProducts.length > 0 && (
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      {m.suggestedProducts.map((p) => (
                        <Link
                          key={p.id}
                          href={`/products/${p.slug}`}
                          onClick={() => setIsOpen(false)}
                          className="bg-white border border-gray-200 rounded-lg overflow-hidden hover:border-black transition-colors block"
                        >
                          <div className="aspect-[5/6] bg-gray-100">
                            <SafeImage src={p.image} alt={p.name} className="w-full h-full object-cover object-top" />
                          </div>
                          <div className="p-2">
                            <p className="text-[11px] font-semibold text-black line-clamp-1">{p.name}</p>
                            <p className="text-[11px] font-bold text-[#222222] mt-0.5">
                              ${p.price.toLocaleString()}
                            </p>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}

                  {/* Source References */}
                  {m.sources && m.sources.length > 0 && (
                    <div className="mt-2.5 pt-2 border-t border-gray-200 flex flex-wrap gap-1.5">
                      <span className="text-[10px] font-semibold uppercase text-gray-500 flex items-center gap-1">
                        <Sparkles size={10} /> Sources:
                      </span>
                      {m.sources.map((src, i) => {
                        const rawUrl = src.url?.trim();
                        const safeUrl = rawUrl
                          ? rawUrl.replace(/^https?:\/\/localhost(?::\d+)?/i, '') || undefined
                          : undefined;
                        if (!safeUrl) {
                          return (
                            <span
                              key={i}
                              className="text-[10px] bg-white border border-gray-300 px-2 py-0.5 rounded-full text-[#222222]"
                            >
                              {src.title}
                            </span>
                          );
                        }
                        if (/^https?:\/\//i.test(safeUrl)) {
                          return (
                            <a
                              key={i}
                              href={safeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[10px] bg-white border border-gray-300 px-2 py-0.5 rounded-full text-[#222222] hover:border-black inline-flex items-center gap-1"
                            >
                              {src.title}
                              <ExternalLink size={9} />
                            </a>
                          );
                        }
                        return (
                          <Link
                            key={i}
                            href={safeUrl}
                            onClick={() => setIsOpen(false)}
                            className="text-[10px] bg-white border border-gray-300 px-2 py-0.5 rounded-full text-[#222222] hover:border-black"
                          >
                            {src.title}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Follow-up Suggestion Pills */}
                {m.role === 'assistant' && m.followUpSuggestions && m.followUpSuggestions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2 max-w-[92%]">
                    {m.followUpSuggestions.map((s) => (
                      <button
                        key={s}
                        onClick={() => sendMessage(s)}
                        className="text-[11px] px-2.5 py-1 rounded-full border border-gray-300 bg-white text-[#333333] hover:border-black hover:text-black text-left"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}

                <span className="text-[10px] text-gray-400 mt-1 px-1">{m.timestamp}</span>
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-2 text-xs text-gray-500 bg-[#f6f6f8] border border-[#e5e5e5] px-3.5 py-2.5 rounded-2xl w-fit">
                <span className="w-2 h-2 rounded-full bg-black animate-bounce" />
                <span className="w-2 h-2 rounded-full bg-black animate-bounce [animation-delay:0.15s]" />
                <span className="w-2 h-2 rounded-full bg-black animate-bounce [animation-delay:0.3s]" />
                <span className="ml-1">Checking details...</span>
              </div>
            )}
          </div>

          {/* Satisfaction Rating Bar */}
          <div className="px-4 py-1.5 bg-[#fafafa] border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-500 shrink-0">
            <span>Rate this support chat:</span>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button key={star} onClick={() => handleRate(star)} aria-label={`Rate ${star} stars`}>
                  <Star
                    size={13}
                    className={star <= rating ? 'fill-black text-black' : 'text-gray-300 hover:text-black'}
                  />
                </button>
              ))}
            </div>
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-3 border-t border-[#e5e5e5] bg-white flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about an order, return, or outfit..."
              className="flex-1 h-10 px-3.5 text-[13px] border border-gray-300 rounded-[10px] outline-none focus:border-black"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              aria-label="Send message"
              className="w-10 h-10 rounded-[10px] bg-[#222222] hover:bg-black disabled:opacity-40 text-white flex items-center justify-center shrink-0"
            >
              <Send size={15} />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
