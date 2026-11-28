'use client';

import React from 'react';
import { Sparkles, MessageCircle } from 'lucide-react';

export interface AskPromptOption {
  label: string;
  prompt: string;
}

export function openShopAssistChat(prompt?: string) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('shopassist:open-chat', { detail: { prompt } }));
}

export default function AskAICta({
  title = 'Need Instant AI Help?',
  subtitle = 'Get live answers from ShopAssist AI or trigger permitted order & return workflows right away.',
  prompts,
  compact = false,
}: {
  title?: string;
  subtitle?: string;
  prompts: AskPromptOption[];
  compact?: boolean;
}) {
  return (
    <div
      className={
        compact
          ? 'border border-neutral-200 bg-neutral-50/80 p-4 rounded-sm'
          : 'border border-neutral-200 bg-neutral-50 p-6 sm:p-8 mt-8'
      }
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-600 mb-1">
            <Sparkles className="w-3.5 h-3.5 text-neutral-900" />
            AI Customer Support Agent
          </p>
          <h3 className="text-sm sm:text-base font-bold uppercase tracking-wider text-neutral-900">
            {title}
          </h3>
          {subtitle && <p className="text-xs sm:text-sm text-neutral-600 mt-1">{subtitle}</p>}
        </div>
        <button
          type="button"
          onClick={() => openShopAssistChat()}
          className="inline-flex items-center justify-center gap-2 bg-neutral-900 text-white px-4 py-2.5 text-xs font-semibold uppercase tracking-widest hover:bg-neutral-800 transition shrink-0"
        >
          <MessageCircle className="w-3.5 h-3.5" />
          Open AI Chat
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {prompts.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => openShopAssistChat(item.prompt)}
            className="text-xs px-3 py-1.5 bg-white border border-neutral-300 text-neutral-800 hover:border-neutral-900 hover:bg-neutral-900 hover:text-white transition font-medium"
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
