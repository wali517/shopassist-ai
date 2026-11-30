'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Heart } from 'lucide-react';
import { useWishlist } from '@/components/providers/Providers';
import Breadcrumb from '@/components/store/Breadcrumb';
import ProductGrid from '@/components/store/ProductGrid';
import type { StoreProductCardData } from '@/components/store/ProductCard';
import { ProductGridSkeleton } from '@/components/ui/Skeletons';

export default function WishlistPage() {
  const { wishlist } = useWishlist();
  const [products, setProducts] = useState<StoreProductCardData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/products?limit=50')
      .then((r) => r.json())
      .then((j) => {
        const all: StoreProductCardData[] = j.data || [];
        setProducts(all.filter((p) => wishlist.includes(p._id || p.id || p.slug)));
      })
      .finally(() => setLoading(false));
  }, [wishlist]);

  return (
    <div className="max-w-[1440px] mx-auto px-4 md:px-8 pb-20">
      <Breadcrumb items={[{ label: 'Wishlist' }]} />
      <h1 className="sapphire-section-heading text-2xl my-6">Saved Wishlist ({products.length})</h1>

      {loading ? (
        <ProductGridSkeleton count={4} />
      ) : products.length === 0 ? (
        <div className="py-16 text-center border border-[#e5e5e5] rounded-xl bg-[#fafafa]">
          <Heart size={40} className="mx-auto text-gray-300 mb-3" />
          <p className="text-sm font-semibold uppercase text-black">Your Wishlist is Empty</p>
          <p className="text-xs text-gray-500 mt-1 mb-5">Tap the heart icon on any product to save it here.</p>
          <Link href="/products" className="sapphire-btn-primary">Browse Products</Link>
        </div>
      ) : (
        <ProductGrid products={products} columns={4} />
      )}
    </div>
  );
}
