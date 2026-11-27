'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { SlidersHorizontal, X } from 'lucide-react';
import Breadcrumb from '@/components/store/Breadcrumb';
import ProductGrid from '@/components/store/ProductGrid';
import ProductFilters from '@/components/store/ProductFilters';
import type { StoreProductCardData } from '@/components/store/ProductCard';
import { subscribeStoreSync } from '@/lib/sync';

interface CategoryData {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  image?: string;
}

const QUICK_SUBCATEGORIES = [
  { label: "WINTER '26", href: '/products?sort=newest' },
  { label: 'CASUAL', href: '/products?category=ready-to-wear&search=shirt' },
  { label: 'SMART CASUAL', href: '/products?category=ready-to-wear&search=khaddar' },
  { label: 'FORMAL', href: '/products?search=velvet' },
  { label: 'SHIRTS', href: '/products?search=shirt' },
  { label: 'DUPATTAS | SHAWLS', href: '/products?search=shawl' },
  { label: 'BOTTOMS', href: '/products?search=pants' },
  { label: 'UNSTITCHED', href: '/category/unstitched' },
  { label: 'WEST', href: '/category/west' },
];

export default function CategoryPage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug || '';

  const [category, setCategory] = useState<CategoryData | null>(null);
  const [categories, setCategories] = useState<{ name: string; slug: string }[]>([]);
  const [products, setProducts] = useState<StoreProductCardData[]>([]);
  const [sort, setSort] = useState('createdAt_desc');
  const [columns, setColumns] = useState<2 | 3 | 4>(4);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filters, setFilters] = useState({
    category: '',
    minPrice: '',
    maxPrice: '',
    size: '',
    color: '',
  });
  const [loading, setLoading] = useState(true);

  const activeCategory = filters.category || slug || 'all';

  const loadCategoryData = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      qs.set('category', activeCategory);
      qs.set('sort', sort);
      qs.set('limit', '24');
      if (filters.minPrice) qs.set('minPrice', filters.minPrice);
      if (filters.maxPrice) qs.set('maxPrice', filters.maxPrice);
      if (filters.size) qs.set('size', filters.size);
      if (filters.color) qs.set('color', filters.color);

      const [catRes, prodRes] = await Promise.all([
        fetch('/api/categories', { cache: 'no-store' }),
        fetch(`/api/products?${qs.toString()}`, { cache: 'no-store' }),
      ]);
      const [catJson, prodJson] = await Promise.all([catRes.json(), prodRes.json()]);
      const list = catJson.data || [];
      setCategories(list);
      const match = list.find((c: CategoryData) => c.slug === slug);
      setCategory(match || { _id: slug, name: slug.replace(/-/g, ' '), slug });
      setProducts(prodJson.data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [slug, activeCategory, sort, filters.minPrice, filters.maxPrice, filters.size, filters.color]);

  useEffect(() => {
    void Promise.resolve().then(() => loadCategoryData());
    return subscribeStoreSync((topic) => {
      if (topic === 'all' || topic === 'products' || topic === 'categories') {
        void loadCategoryData();
      }
    });
  }, [loadCategoryData]);

  return (
    <div className="w-full pb-16 bg-white">
      <div className="px-4 md:px-8">
        <Breadcrumb items={[{ label: 'Woman', href: '/products' }, { label: category?.name || slug }]} />

        {/* Sapphire PLP Header: Title + Pipe-Separated Quick Links + Grid Switcher */}
        <div className="pt-5 pb-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="text-[24px] md:text-[30px] font-medium uppercase tracking-[0.06em] text-black">
              {category?.name || slug.replace(/-/g, ' ')}
            </h1>

            {/* 2 / 3 / 4 Column Layout Switcher Icons */}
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
            {QUICK_SUBCATEGORIES.map((sub, i) => (
              <React.Fragment key={sub.label}>
                {i > 0 && <span className="text-gray-300">|</span>}
                <Link href={sub.href} className="whitespace-nowrap hover:underline underline-offset-4">
                  {sub.label}
                </Link>
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* Sapphire Filter + Sort Bar (h: 56px) */}
        <div className="h-[56px] border-t border-b border-[#e5e5e5] flex items-center justify-between mb-4">
          <button
            onClick={() => setFiltersOpen(true)}
            className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.12em] text-black hover:opacity-70"
          >
            <SlidersHorizontal size={14} /> FILTER +
            <span className="text-[#696969] font-normal ml-1">({products.length} Products)</span>
          </button>

          <div className="flex items-center gap-2">
            <span className="text-[12px] font-semibold uppercase tracking-[0.12em] text-black hidden sm:inline">
              SORT:
            </span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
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

      {/* Full-Bleed Sapphire 5:6 Product Grid */}
      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-[2px]">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="aspect-[5/6] bg-gray-100 animate-pulse" />
          ))}
        </div>
      ) : (
        <ProductGrid products={products} columns={columns} gap="tight" aspect="5/6" />
      )}

      {/* Slide-Over Filter Drawer */}
      {filtersOpen && (
        <div className="fixed inset-0 z-[80] flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setFiltersOpen(false)} />
          <div className="relative z-10 w-80 max-w-[86vw] bg-white h-full p-6 overflow-y-auto flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-4 mb-4 border-b border-[#e5e5e5]">
                <span className="text-xs font-bold uppercase tracking-[0.14em] text-black">
                  Filter ({products.length} Results)
                </span>
                <button onClick={() => setFiltersOpen(false)} aria-label="Close filters">
                  <X size={18} />
                </button>
              </div>
              <ProductFilters
                categories={categories}
                values={{ ...filters, category: activeCategory }}
                onChange={(next) => setFilters(next)}
                onReset={() => setFilters({ category: '', minPrice: '', maxPrice: '', size: '', color: '' })}
              />
            </div>

            <button
              onClick={() => setFiltersOpen(false)}
              className="sapphire-btn-primary w-full mt-6"
            >
              See Results ({products.length})
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
