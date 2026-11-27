'use client';

import React, { useCallback, useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { SlidersHorizontal, X } from 'lucide-react';
import Breadcrumb from '@/components/store/Breadcrumb';
import ProductGrid from '@/components/store/ProductGrid';
import ProductFilters from '@/components/store/ProductFilters';
import type { StoreProductCardData } from '@/components/store/ProductCard';
import { useStoreData } from '@/components/providers/Providers';
import { subscribeStoreSync } from '@/lib/sync';

function ProductsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { categories: liveCategories } = useStoreData();

  const [products, setProducts] = useState<StoreProductCardData[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [columns, setColumns] = useState<2 | 3 | 4>(4);
  const [loading, setLoading] = useState(true);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [sort, setSort] = useState(searchParams.get('sort') || 'createdAt_desc');
  const [filters, setFilters] = useState({
    category: searchParams.get('category') || 'all',
    minPrice: searchParams.get('minPrice') || '',
    maxPrice: searchParams.get('maxPrice') || '',
    size: searchParams.get('size') || '',
    color: searchParams.get('color') || '',
  });
  const searchQuery = searchParams.get('search') || '';
  const saleOnly = searchParams.get('sale') === 'true';
  const featuredOnly = searchParams.get('featured') === 'true';

  const quickLinks = [
    { label: 'ALL', href: '/products' },
    ...liveCategories.map((c) => ({ label: c.name.toUpperCase(), href: `/category/${c.slug}` })),
    { label: 'SPECIAL OFFERS', href: '/products?sale=true' },
  ];

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.category && filters.category !== 'all') params.set('category', filters.category);
      if (filters.minPrice) params.set('minPrice', filters.minPrice);
      if (filters.maxPrice) params.set('maxPrice', filters.maxPrice);
      if (filters.size) params.set('size', filters.size);
      if (filters.color) params.set('color', filters.color);
      if (searchQuery) params.set('search', searchQuery);
      if (saleOnly) params.set('sale', 'true');
      if (featuredOnly) params.set('featured', 'true');
      params.set('sort', sort);
      params.set('page', String(page));
      params.set('limit', '16');

      const res = await fetch(`/api/products?${params.toString()}`, { cache: 'no-store' });
      const json = await res.json();
      setProducts(json.data || []);
      setTotal(json.pagination?.total || 0);
      setPages(json.pagination?.pages || 1);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [filters, sort, page, searchQuery, saleOnly, featuredOnly]);

  useEffect(() => {
    void Promise.resolve().then(() => loadProducts());
    return subscribeStoreSync((topic) => {
      if (topic === 'all' || topic === 'products' || topic === 'categories') {
        void loadProducts();
      }
    });
  }, [loadProducts]);

  const resetFilters = () => {
    setFilters({ category: 'all', minPrice: '', maxPrice: '', size: '', color: '' });
    setPage(1);
    router.push('/products');
  };

  return (
    <div className="w-full pb-16 bg-white">
      <div className="px-4 md:px-8">
        <Breadcrumb items={[{ label: saleOnly ? 'Special Offers' : 'All Collections' }]} />

        {/* Sapphire PLP Header */}
        <div className="pt-5 pb-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="text-[24px] md:text-[30px] font-medium uppercase tracking-[0.06em] text-black">
              {saleOnly ? 'Special Offers' : searchQuery ? `Results for "${searchQuery}"` : 'All Collections'}
            </h1>

            <div className="hidden md:flex items-center gap-2">
              {([2, 3, 4] as const).map((col) => (
                <button
                  key={col}
                  onClick={() => setColumns(col)}
                  aria-label={`${col} column grid`}
                  className={`px-2 py-1 border text-[11px] font-semibold transition-colors ${columns === col
                    ? 'border-black bg-black text-white'
                    : 'border-[#d4d4d4] text-[#565656] hover:border-black'
                    }`}
                >
                  {Array.from({ length: col }).map(() => '|').join(' ')}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3 overflow-x-auto scrollbar-hide text-[12px] md:text-[13px] uppercase tracking-[0.04em] text-black pb-1">
            {quickLinks.map((item, i) => (
              <React.Fragment key={item.label}>
                {i > 0 && <span className="text-gray-300">|</span>}
                <Link href={item.href} className="whitespace-nowrap hover:underline underline-offset-4">
                  {item.label}
                </Link>
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* Filter + Sort Bar */}
        <div className="h-[56px] border-t border-b border-[#e5e5e5] flex items-center justify-between mb-4">
          <button
            onClick={() => setFiltersOpen(true)}
            className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.12em] text-black hover:opacity-70"
          >
            <SlidersHorizontal size={14} /> FILTER +
            <span className="text-[#696969] font-normal ml-1">({total} Products Found)</span>
          </button>

          <div className="flex items-center gap-2">
            <span className="text-[12px] font-semibold uppercase tracking-[0.12em] text-black hidden sm:inline">
              SORT:
            </span>
            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
              className="h-9 px-2 text-[12px] font-medium uppercase tracking-wider text-black bg-white outline-none cursor-pointer"
            >
              <option value="createdAt_desc">Newest</option>
              <option value="bestselling">Best Sellers</option>
              <option value="price_desc">Price High to Low</option>
              <option value="price_asc">Price Low to High</option>
              <option value="name_asc">Name: A–Z</option>
            </select>
          </div>
        </div>
      </div>

      {/* Full-Bleed Product Grid */}
      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-[2px]">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="aspect-[5/6] bg-gray-100 animate-pulse" />
          ))}
        </div>
      ) : (
        <ProductGrid products={products} columns={columns} gap="tight" aspect="5/6" />
      )}

      {pages > 1 && (
        <div className="mt-10 flex items-center justify-center gap-2">
          {Array.from({ length: pages }).map((_, idx) => (
            <button
              key={idx}
              onClick={() => setPage(idx + 1)}
              className={`w-9 h-9 rounded-[8px] text-xs font-semibold border transition-colors ${page === idx + 1
                ? 'bg-black text-white border-black'
                : 'bg-white text-[#222222] border-gray-300 hover:border-black'
                }`}
            >
              {idx + 1}
            </button>
          ))}
        </div>
      )}

      {/* Slide-Over Filter Drawer */}
      {filtersOpen && (
        <div className="fixed inset-0 z-[80] flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setFiltersOpen(false)} />
          <div className="relative z-10 w-80 max-w-[86vw] bg-white h-full p-6 overflow-y-auto flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-4 mb-4 border-b border-[#e5e5e5]">
                <span className="text-xs font-bold uppercase tracking-[0.14em] text-black">
                  Filter ({total} Products)
                </span>
                <button onClick={() => setFiltersOpen(false)} aria-label="Close filters">
                  <X size={18} />
                </button>
              </div>
              <ProductFilters
                categories={liveCategories}
                values={filters}
                onChange={(next) => {
                  setFilters(next);
                  setPage(1);
                }}
                onReset={resetFilters}
              />
            </div>

            <button onClick={() => setFiltersOpen(false)} className="sapphire-btn-primary w-full mt-6">
              See Results ({total})
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ProductsKeyed() {
  const searchParams = useSearchParams();
  return <ProductsContent key={searchParams.toString()} />;
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm text-gray-500">Loading catalog...</div>}>
      <ProductsKeyed />
    </Suspense>
  );
}
