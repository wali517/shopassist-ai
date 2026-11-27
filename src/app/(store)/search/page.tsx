'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Search } from 'lucide-react';
import Breadcrumb from '@/components/store/Breadcrumb';
import ProductGrid from '@/components/store/ProductGrid';
import type { StoreProductCardData } from '@/components/store/ProductCard';

function SearchContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialQ = searchParams.get('q') || '';
  const [query, setQuery] = useState(initialQ);
  const [products, setProducts] = useState<StoreProductCardData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(async () => {
      if (cancelled) return;
      setQuery(initialQ);
      setLoading(true);
      try {
        const res = await fetch(`/api/products?search=${encodeURIComponent(initialQ)}&limit=24`);
        const json = await res.json();
        if (!cancelled) {
          setProducts(json.data || []);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [initialQ]);

  const onSearch = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(`/search?q=${encodeURIComponent(query)}`);
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 md:px-8 pb-20">
      <Breadcrumb items={[{ label: 'Search' }]} />

      <div className="py-8 max-w-xl">
        <h1 className="sapphire-section-heading text-2xl mb-4">
          {initialQ ? `Search Results for "${initialQ}"` : 'Search Catalog'}
        </h1>
        <form onSubmit={onSearch} className="flex gap-2">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Khaddar, Velvet, WEST, Perfumes..."
              className="w-full h-11 pl-10 pr-4 border border-gray-300 rounded-[10px] text-sm outline-none focus:border-black"
            />
          </div>
          <button type="submit" className="sapphire-btn-primary h-11">Search</button>
        </form>
      </div>

      {loading ? (
        <p className="text-sm text-gray-500">Searching MongoDB catalog...</p>
      ) : (
        <ProductGrid products={products} columns={4} />
      )}
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="p-16 text-center text-sm">Loading search...</div>}>
      <SearchContent />
    </Suspense>
  );
}
