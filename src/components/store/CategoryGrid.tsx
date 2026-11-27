import React from 'react';
import Link from 'next/link';
import SafeImage from '@/components/ui/SafeImage';

export interface CategoryTile {
  _id?: string;
  name: string;
  slug: string;
  image?: string;
  description?: string;
}

const FALLBACK_BY_SLUG: Record<string, string> = {
  'ready-to-wear': 'https://images.unsplash.com/photo-1583391733956-6c78276477e2?w=800&h=1060&fit=crop&q=80',
  unstitched: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=800&h=1060&fit=crop&q=80',
  west: 'https://images.unsplash.com/photo-1539533018447-63fcce2678e3?w=800&h=1060&fit=crop&q=80',
  men: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&h=1060&fit=crop&q=80',
  fragrances: 'https://images.unsplash.com/photo-1541643600914-78b084683601?w=800&h=1060&fit=crop&q=80',
  kids: 'https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?w=800&h=1060&fit=crop&q=80',
  home: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=800&h=1060&fit=crop&q=80',
};

export default function CategoryGrid({ categories }: { categories: CategoryTile[] }) {
  if (!categories || categories.length === 0) return null;

  return (
    <section className="max-w-[1440px] mx-auto px-4 md:px-8 py-12 md:py-16">
      <div className="flex items-center justify-between mb-7">
        <h2 className="sapphire-section-heading text-lg md:text-[22px]">Shop By Category</h2>
        <Link
          href="/products"
          className="text-xs font-semibold uppercase tracking-[0.14em] text-black underline underline-offset-4 hover:opacity-70"
        >
          View All
        </Link>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 md:gap-5">
        {categories.slice(0, 4).map((cat) => {
          const fallback =
            FALLBACK_BY_SLUG[cat.slug] ||
            'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=800&h=1060&fit=crop&q=80';
          return (
            <Link key={cat.slug} href={`/category/${cat.slug}`} className="group block">
              <div className="aspect-[3/4] bg-[#f5f5f5] overflow-hidden relative">
                <SafeImage
                  src={cat.image || fallback}
                  fallbackSrc={fallback}
                  alt={cat.name}
                  className="w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-105"
                  loading="lazy"
                />
              </div>
              <div className="mt-3 text-center">
                <p className="text-[14px] md:text-[16px] font-semibold uppercase tracking-[0.14em] text-black">
                  {cat.name}
                </p>
                <span className="inline-block mt-1 text-[11px] font-medium uppercase tracking-[0.16em] text-[#666666] group-hover:text-black underline underline-offset-4">
                  Shop Now
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
