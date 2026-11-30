'use client';

import React from 'react';

export function SkeletonBox({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse bg-neutral-200/80 rounded ${className}`} />;
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 px-4 md:px-8 py-6">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="space-y-2.5">
          <div className="aspect-[5/6] bg-neutral-200/80 animate-pulse" />
          <SkeletonBox className="h-3.5 w-3/4" />
          <SkeletonBox className="h-3 w-1/3" />
        </div>
      ))}
    </div>
  );
}

export function StoreHomeSkeleton() {
  return (
    <div className="bg-white space-y-12 pb-16">
      <div className="w-full h-[100svh] min-h-[580px] max-h-[820px] bg-neutral-200 animate-pulse" />
      <div className="max-w-[1440px] mx-auto px-4 md:px-9 space-y-6">
        <div className="flex flex-col lg:flex-row gap-8 items-center">
          <div className="w-full lg:w-[28%] space-y-3">
            <SkeletonBox className="h-8 w-36" />
            <SkeletonBox className="h-4 w-full" />
            <SkeletonBox className="h-4 w-2/3" />
          </div>
          <div className="w-full lg:w-[72%] grid grid-cols-2 md:grid-cols-4 gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="aspect-[3/4] bg-neutral-200 animate-pulse" />
            ))}
          </div>
        </div>
      </div>
      <ProductGridSkeleton count={8} />
    </div>
  );
}

export function ProductDetailSkeleton() {
  return (
    <div className="max-w-[1440px] mx-auto px-4 md:px-10 py-10">
      <SkeletonBox className="h-4 w-48 mb-6" />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 grid grid-cols-2 gap-3">
          <div className="aspect-[4/5] bg-neutral-200 animate-pulse" />
          <div className="aspect-[4/5] bg-neutral-200 animate-pulse" />
        </div>
        <div className="lg:col-span-5 space-y-4">
          <SkeletonBox className="h-7 w-3/4" />
          <SkeletonBox className="h-5 w-1/3" />
          <SkeletonBox className="h-10 w-full" />
          <div className="flex gap-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <SkeletonBox key={i} className="h-9 w-12" />
            ))}
          </div>
          <SkeletonBox className="h-12 w-full" />
          <SkeletonBox className="h-24 w-full" />
        </div>
      </div>
    </div>
  );
}

export function AdminDashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="bg-white border border-[#e5e5e5] rounded-2xl p-5 space-y-3">
            <SkeletonBox className="w-10 h-10 rounded-xl" />
            <SkeletonBox className="h-7 w-24" />
            <SkeletonBox className="h-3.5 w-32" />
          </div>
        ))}
      </div>
      <div className="bg-white border border-[#e5e5e5] rounded-2xl p-5 space-y-4">
        <SkeletonBox className="h-4 w-64" />
        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-3">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="bg-[#f9f9fb] border border-[#ececec] rounded-xl p-3.5 space-y-2">
              <SkeletonBox className="w-5 h-5 mx-auto rounded-full" />
              <SkeletonBox className="h-6 w-12 mx-auto" />
              <SkeletonBox className="h-3 w-20 mx-auto" />
            </div>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 bg-white border border-[#e5e5e5] rounded-2xl p-5 space-y-3">
          <SkeletonBox className="h-4 w-40 mb-4" />
          {Array.from({ length: 5 }).map((_, i) => (
            <SkeletonBox key={i} className="h-10 w-full rounded-lg" />
          ))}
        </div>
        <div className="bg-white border border-[#e5e5e5] rounded-2xl p-5 space-y-3">
          <SkeletonBox className="h-4 w-36 mb-4" />
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonBox key={i} className="h-12 w-full rounded-xl" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function AdminTableSkeleton({ rows = 6, cols = 6 }: { rows?: number; cols?: number }) {
  return (
    <div className="bg-white border border-[#e5e5e5] rounded-2xl overflow-hidden shadow-xs">
      <div className="p-5 border-b border-[#efefef] flex justify-between items-center">
        <SkeletonBox className="h-4 w-44" />
        <SkeletonBox className="h-8 w-28 rounded-xl" />
      </div>
      <div className="p-4 space-y-3">
        {Array.from({ length: rows }).map((_, rIdx) => (
          <div key={rIdx} className="grid gap-4 items-center" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
            {Array.from({ length: cols }).map((_, cIdx) => (
              <SkeletonBox key={cIdx} className="h-5 w-full" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminAnalyticsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="bg-white border border-[#e5e5e5] rounded-2xl p-4 space-y-2.5">
            <SkeletonBox className="w-5 h-5 rounded-full" />
            <SkeletonBox className="h-6 w-16" />
            <SkeletonBox className="h-3 w-28" />
          </div>
        ))}
      </div>
      <div className="bg-white border border-[#e5e5e5] rounded-2xl p-5">
        <div className="flex flex-col md:flex-row gap-3">
          <SkeletonBox className="h-10 flex-1 rounded-xl" />
          <SkeletonBox className="h-10 w-full md:w-72 rounded-xl" />
        </div>
      </div>
      <div className="bg-white border border-[#e5e5e5] rounded-2xl p-5 space-y-3">
        <SkeletonBox className="h-4 w-48 mb-2" />
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="border border-[#efefef] rounded-xl p-4 space-y-2">
            <SkeletonBox className="h-4 w-40" />
            <SkeletonBox className="h-3 w-3/4" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminDetailSkeleton() {
  return (
    <div className="max-w-5xl space-y-6">
      <SkeletonBox className="h-4 w-40" />
      <div className="bg-white border border-[#e5e5e5] rounded-2xl p-6 space-y-4">
        <SkeletonBox className="h-6 w-56" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <SkeletonBox className="h-20 rounded-xl" />
          <SkeletonBox className="h-20 rounded-xl" />
          <SkeletonBox className="h-20 rounded-xl" />
        </div>
      </div>
      <div className="bg-white border border-[#e5e5e5] rounded-2xl p-6 space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <SkeletonBox key={i} className="h-16 w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}
