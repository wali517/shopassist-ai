'use client';

import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface AdminPaginationProps {
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  itemLabel?: string;
  compact?: boolean;
}

const PRESET_SIZES = [20, 50, 100];

export default function AdminPagination({
  page,
  pageSize,
  totalItems,
  onPageChange,
  onPageSizeChange,
  itemLabel = 'items',
  compact = false,
}: AdminPaginationProps) {
  const [customMode, setCustomMode] = useState(!PRESET_SIZES.includes(pageSize));
  const [customInput, setCustomInput] = useState(String(pageSize));

  const totalPages = Math.max(1, Math.ceil(totalItems / Math.max(1, pageSize)));
  const safePage = Math.min(page, totalPages);
  const startIdx = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(totalItems, safePage * pageSize);

  const handleSelectChange = (val: string) => {
    if (val === 'custom') {
      setCustomMode(true);
      setCustomInput(String(pageSize));
      return;
    }
    const num = Number.parseInt(val, 10);
    if (Number.isFinite(num) && num >= 1) {
      setCustomMode(false);
      setCustomInput(String(num));
      onPageSizeChange(num);
    }
  };

  const applyCustomSize = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseInt(customInput, 10);
    if (!Number.isFinite(parsed) || parsed < 1) return;
    const clamped = Math.min(500, Math.max(1, parsed));
    setCustomInput(String(clamped));
    onPageSizeChange(clamped);
  };

  const pageNumbers: (number | 'ellipsis-left' | 'ellipsis-right')[] = [];
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) pageNumbers.push(i);
  } else {
    pageNumbers.push(1);
    if (safePage > 3) pageNumbers.push('ellipsis-left');
    const winStart = Math.max(2, safePage - 1);
    const winEnd = Math.min(totalPages - 1, safePage + 1);
    for (let i = winStart; i <= winEnd; i++) pageNumbers.push(i);
    if (safePage < totalPages - 2) pageNumbers.push('ellipsis-right');
    pageNumbers.push(totalPages);
  }

  return (
    <div
      className={`border-t border-[#efefef] bg-[#fafafa] flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
        compact ? 'px-4 py-3 text-[11px]' : 'px-4 sm:px-5 py-3.5 text-xs'
      }`}
    >
      {/* Left: Range + Customizable Page Size */}
      <div className="flex flex-wrap items-center gap-2.5 text-[#555555]">
        <span>
          Showing <strong className="text-black">{startIdx}</strong>–
          <strong className="text-black">{endIdx}</strong> of{' '}
          <strong className="text-black">{totalItems}</strong> {itemLabel}
        </span>

        <div className="flex items-center gap-1.5">
          <label className="text-[11px] text-[#666666]">Show:</label>
          <select
            aria-label={`Items per page for ${itemLabel}`}
            value={customMode ? 'custom' : PRESET_SIZES.includes(pageSize) ? String(pageSize) : 'custom'}
            onChange={(e) => handleSelectChange(e.target.value)}
            className="bg-white border border-[#e5e5e5] hover:border-black rounded-lg px-2 py-1 text-xs font-medium text-black outline-none cursor-pointer transition-colors"
          >
            {PRESET_SIZES.map((sz) => (
              <option key={sz} value={sz}>
                {sz} / page
              </option>
            ))}
            <option value="custom">
              {PRESET_SIZES.includes(pageSize) ? 'Custom...' : `Custom (${pageSize})`}
            </option>
          </select>

          {customMode && (
            <form onSubmit={applyCustomSize} className="inline-flex items-center gap-1">
              <input
                type="number"
                min={1}
                max={500}
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                aria-label="Custom items per page"
                className="w-16 bg-white border border-[#e5e5e5] hover:border-black rounded-lg px-2 py-1 text-xs text-black outline-none"
              />
              <button
                type="submit"
                className="px-2.5 py-1 bg-black hover:bg-neutral-800 text-white rounded-lg text-[11px] font-semibold cursor-pointer transition-colors"
              >
                Apply
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Right: Page Controls */}
      {totalPages > 1 && (
        <div className="flex items-center gap-1 flex-wrap">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => onPageChange(safePage - 1)}
            aria-label="Previous page"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#e5e5e5] hover:border-black text-black font-medium cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" /> Prev
          </button>

          {pageNumbers.map((entry) =>
            typeof entry === 'string' ? (
              <span key={entry} className="px-1.5 text-neutral-400">
                …
              </span>
            ) : (
              <button
                key={entry}
                type="button"
                onClick={() => onPageChange(entry)}
                className={`min-w-[28px] h-7 px-2 rounded-lg font-semibold cursor-pointer transition-colors ${
                  entry === safePage
                    ? 'bg-black text-white border border-black'
                    : 'bg-white border border-[#e5e5e5] hover:border-black text-black'
                }`}
              >
                {entry}
              </button>
            )
          )}

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => onPageChange(safePage + 1)}
            aria-label="Next page"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#e5e5e5] hover:border-black text-black font-medium cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            Next <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
