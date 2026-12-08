'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';
import Breadcrumb from '@/components/store/Breadcrumb';
import ProductGrid from '@/components/store/ProductGrid';
import type { StoreProductCardData } from '@/components/store/ProductCard';

export default function SearchClient({
  initialQuery,
  initialProducts,
}: {
  initialQuery: string;
  initialProducts: StoreProductCardData[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);

  const onSearch = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(`/search?q=${encodeURIComponent(query)}`);
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 md:px-8 pb-20">
      <Breadcrumb items={[{ label: 'Search' }]} />

      <div className="py-8 max-w-xl">
        <h1 className="sapphire-section-heading text-2xl mb-4">
          {initialQuery ? `Search Results for "${initialQuery}"` : 'Search Catalog'}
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
          <button type="submit" className="sapphire-btn-primary h-11">
            Search
          </button>
        </form>
      </div>

      <ProductGrid products={initialProducts} columns={4} />
    </div>
  );
}
