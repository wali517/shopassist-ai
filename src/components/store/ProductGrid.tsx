import React from 'react';
import ProductCard, { StoreProductCardData } from './ProductCard';

interface ProductGridProps {
  products: StoreProductCardData[];
  columns?: 2 | 3 | 4;
  gap?: 'default' | 'tight';
  aspect?: '5/6' | '3/4';
}

export default function ProductGrid({
  products,
  columns = 4,
  gap = 'tight',
  aspect = '5/6',
}: ProductGridProps) {
  const colClass = {
    2: 'grid-cols-2',
    3: 'grid-cols-2 md:grid-cols-3',
    4: 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4',
  }[columns];

  const gapClass =
    gap === 'tight'
      ? 'gap-x-[2px] md:gap-x-[4px] gap-y-[18px]'
      : 'gap-x-3 md:gap-x-4 gap-y-6';

  if (!products || products.length === 0) {
    return (
      <div className="py-16 text-center border border-dashed border-gray-200 rounded-lg mx-4">
        <p className="text-base font-semibold uppercase tracking-widest text-gray-500">No Products Found</p>
        <p className="text-xs text-gray-400 mt-1">Try adjusting your filters or search criteria.</p>
      </div>
    );
  }

  return (
    <div className={`grid ${colClass} ${gapClass}`}>
      {products.map((product) => (
        <ProductCard
          key={product._id || product.id || product.slug}
          product={product}
          aspect={aspect}
        />
      ))}
    </div>
  );
}
