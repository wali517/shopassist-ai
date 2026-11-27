'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search, X, ArrowRight, Loader2 } from 'lucide-react';
import SafeImage from '@/components/ui/SafeImage';
import { useSearch, useStoreData } from '@/components/providers/Providers';

interface SearchResultProduct {
  _id: string;
  name: string;
  slug: string;
  price: number;
  comparePrice?: number;
  images: string[];
  colors?: string[];
  category?: { name: string; slug: string };
}

export default function SearchOverlay() {
  const { isSearchOpen, closeSearch } = useSearch();
  const { storefront } = useStoreData();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResultProduct[]>([]);
  const [inspiration, setInspiration] = useState<SearchResultProduct[]>([]);
  const [loading, setLoading] = useState(false);

  const suggestions = storefront?.searchSuggestions || [];

  useEffect(() => {
    if (!isSearchOpen) return;
    setTimeout(() => inputRef.current?.focus(), 80);
    if (inspiration.length === 0) {
      fetch('/api/products?featured=true&limit=4', { cache: 'no-store' })
        .then((r) => r.json())
        .then((d) => {
          const items = Array.isArray(d.data) ? d.data : [];
          setInspiration(items.slice(0, 4));
        })
        .catch(() => {});
    }
  }, [isSearchOpen, inspiration.length]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      Promise.resolve().then(() => setResults([]));
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/products?search=${encodeURIComponent(trimmed)}&limit=8`,
          { cache: 'no-store' }
        );
        if (res.ok) {
          const data = await res.json();
          setResults(Array.isArray(data.data) ? data.data : []);
        }
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [query]);

  if (!isSearchOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    closeSearch();
    router.push(`/search?q=${encodeURIComponent(q)}`);
  };

  return (
    <div className="fixed inset-0 z-[80] flex justify-end">
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-[1px]"
        onClick={closeSearch}
      />
      <aside className="relative z-10 w-full max-w-[448px] bg-white h-full flex flex-col shadow-2xl">
        <div className="p-5 border-b border-[#efefef]">
          <div className="flex items-center justify-between mb-3.5">
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.14em] text-black">
              SEARCH
            </h2>
            <button
              type="button"
              onClick={closeSearch}
              aria-label="Close search drawer"
              className="p-1.5 rounded-full hover:bg-neutral-100 text-black cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="relative">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Find Your Favourites"
              className="w-full h-[42px] pl-10 pr-10 rounded-[10px] border border-[#e5e5e5] bg-[#f8f8f8] text-[13px] text-black placeholder:text-neutral-500 focus:outline-none focus:border-black focus:bg-white transition-colors"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-black cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </form>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {suggestions.length > 0 && (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-neutral-500 mb-3">
                Suggestions For You:
              </p>
              <div className="flex flex-wrap gap-2">
                {suggestions.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => setQuery(term)}
                    className="px-3.5 py-1.5 rounded-full border border-[#e5e5e5] bg-[#fafafa] hover:border-black hover:bg-black hover:text-white text-[12px] text-[#222] transition-colors cursor-pointer"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
          )}

          {query.trim() ? (
            <div>
              <div className="flex items-center justify-between mb-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-neutral-500">
                  {loading
                    ? 'Searching...'
                    : `${results.length} Result${results.length === 1 ? '' : 's'}`}
                </p>
                {loading && <Loader2 className="w-3.5 h-3.5 animate-spin text-neutral-500" />}
              </div>

              {!loading && results.length === 0 ? (
                <div className="py-10 text-center text-[13px] text-neutral-500">
                  No products found matching &ldquo;{query}&rdquo;.
                </div>
              ) : (
                <div className="space-y-3">
                  {results.map((product) => (
                    <Link
                      key={product._id}
                      href={`/products/${product.slug || product._id}`}
                      onClick={closeSearch}
                      className="flex items-center gap-3.5 p-2 rounded-[10px] hover:bg-[#fafafa] border border-transparent hover:border-[#efefef] transition-colors group"
                    >
                      <div className="w-16 h-20 bg-neutral-100 rounded-[8px] overflow-hidden shrink-0">
                        <SafeImage
                          src={product.images[0]}
                          alt={product.name}
                          className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[12px] font-medium uppercase tracking-[0.04em] text-[#222] line-clamp-2">
                          {product.name}
                        </p>
                        <p className="text-[11px] text-neutral-500 mt-0.5">
                          {product.category?.name || product.colors?.[0] || 'ShopAssist AI'}
                        </p>
                        <p className="text-[12px] font-semibold text-black mt-1">
                          Rs.{product.price.toLocaleString()}
                        </p>
                      </div>
                    </Link>
                  ))}

                  <Link
                    href={`/search?q=${encodeURIComponent(query.trim())}`}
                    onClick={closeSearch}
                    className="mt-4 w-full h-[40px] rounded-[10px] bg-black text-white text-[11px] font-semibold uppercase tracking-[0.12em] flex items-center justify-center gap-2 hover:bg-neutral-800 transition-colors"
                  >
                    View All Results <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}
            </div>
          ) : (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-neutral-500 mb-3">
                Need some inspiration?
              </p>
              <div className="grid grid-cols-2 gap-3.5">
                {inspiration.map((product) => (
                  <Link
                    key={product._id}
                    href={`/products/${product.slug || product._id}`}
                    onClick={closeSearch}
                    className="group block"
                  >
                    <div className="aspect-[5/6] bg-neutral-100 rounded-[8px] overflow-hidden mb-2">
                      <SafeImage
                        src={product.images[0]}
                        alt={product.name}
                        className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                      />
                    </div>
                    <p className="text-[11px] font-medium uppercase tracking-[0.03em] text-[#222] line-clamp-1">
                      {product.name}
                    </p>
                    <p className="text-[12px] font-semibold text-black mt-0.5">
                      Rs.{product.price.toLocaleString()}
                    </p>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
