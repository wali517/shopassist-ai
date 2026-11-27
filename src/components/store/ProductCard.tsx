'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Heart, Maximize2, ShoppingBag } from 'lucide-react';
import { useCart, useWishlist } from '@/components/providers/Providers';
import SafeImage from '@/components/ui/SafeImage';
import toast from 'react-hot-toast';

export interface StoreProductCardData {
  _id?: string;
  id?: string;
  slug: string;
  name: string;
  price: number;
  comparePrice?: number;
  images: string[];
  sizes?: string[];
  colors?: string[];
  material?: string;
  subcategory?: string;
  sku?: string;
  stock?: number;
  badge?: string;
  category?: { name?: string; slug?: string } | string;
}

const FALLBACK_PRODUCT_IMG =
  'https://images.unsplash.com/photo-1583391733956-6c78276477e2?w=800&h=960&fit=crop&q=80';

export default function ProductCard({
  product,
  aspect = '5/6',
}: {
  product: StoreProductCardData;
  aspect?: '5/6' | '3/4';
}) {
  const { addItem, openCart } = useCart();
  const { toggleWishlist, isWishlisted } = useWishlist();
  const [hovered, setHovered] = useState(false);

  const pid = product._id || product.id || product.slug;
  const wishlisted = isWishlisted(pid);
  const primaryImg = product.images?.[0] || FALLBACK_PRODUCT_IMG;
  const secondaryImg = product.images?.[1] || primaryImg;
  const isDiscounted = Boolean(product.comparePrice && product.comparePrice > product.price);
  const discountPct = isDiscounted
    ? Math.round(((product.comparePrice! - product.price) / product.comparePrice!) * 100)
    : 0;
  const isSoldOut = product.stock !== undefined && product.stock <= 0;
  const categoryLabel =
    product.subcategory ||
    (typeof product.category === 'object' ? product.category?.name : product.category) ||
    product.material ||
    "SHOPASSIST AI WINTER '26";

  const quickAddSize = (size: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isSoldOut) return;
    addItem({
      id: `${pid}-${size}-${product.colors?.[0] || 'default'}`,
      productId: pid,
      name: product.name,
      price: product.price,
      compareAtPrice: product.comparePrice,
      image: primaryImg,
      size,
      color: product.colors?.[0] || '',
      quantity: 1,
      slug: product.slug,
      sku: product.sku,
    });
    openCart();
    toast.success(`${product.name} (${size}) added to bag`);
  };

  return (
    <div
      className="group flex flex-col"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Portrait Image Container matching Sapphire 5:6 (PLP) or 3:4 (Trending) */}
      <Link
        href={`/products/${product.slug}`}
        className={`relative block ${aspect === '3/4' ? 'aspect-[3/4]' : 'aspect-[5/6]'} bg-[#f5f5f5] overflow-hidden`}
      >
        <SafeImage
          src={primaryImg}
          fallbackSrc={FALLBACK_PRODUCT_IMG}
          alt={product.name}
          className={`w-full h-full object-cover object-top transition-opacity duration-500 ${
            hovered && secondaryImg !== primaryImg ? 'opacity-0' : 'opacity-100'
          }`}
          loading="lazy"
        />
        {secondaryImg !== primaryImg && (
          <SafeImage
            src={secondaryImg}
            fallbackSrc={FALLBACK_PRODUCT_IMG}
            alt={`${product.name} alternate`}
            className={`absolute inset-0 w-full h-full object-cover object-top transition-opacity duration-500 ${
              hovered ? 'opacity-100' : 'opacity-0'
            }`}
            loading="lazy"
          />
        )}

        {/* Top-Right Badge + Wishlist matching Sapphire */}
        <div className="absolute top-2 right-2 z-10 flex items-center gap-1.5">
          {isSoldOut ? (
            <span className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider bg-black/75 text-white">
              SOLD OUT
            </span>
          ) : isDiscounted ? (
            <span className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider bg-[#D22B2B] text-white">
              -{discountPct}%
            </span>
          ) : product.badge ? (
            <span className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider bg-black/45 backdrop-blur-[2px] text-white">
              {product.badge.toLowerCase() === 'new' ? 'NEW IN' : product.badge.toUpperCase()}
            </span>
          ) : null}

          <button
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              toggleWishlist(pid);
              toast.success(wishlisted ? 'Removed from wishlist' : 'Saved to wishlist');
            }}
            aria-label="Toggle wishlist"
            className="w-7 h-7 rounded-full bg-white/85 hover:bg-white flex items-center justify-center transition-colors"
          >
            <Heart size={13} className={wishlisted ? 'fill-black text-black' : 'text-[#222222]'} />
          </button>
        </div>

        {/* Bottom-Right Quick View Circle */}
        <span
          aria-hidden="true"
          className="hidden md:flex absolute bottom-3 right-3 z-10 w-8 h-8 rounded-full bg-white/85 text-black items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-sm"
        >
          <Maximize2 size={13} />
        </span>

        {/* Sapphire Hover Quick-Size Bar (.size-detail-hover) */}
        {!isSoldOut && (
          <div className="hidden md:flex absolute bottom-0 left-0 right-0 bg-white/90 backdrop-blur-[2px] px-2.5 py-2.5 flex-col items-center justify-center gap-2 translate-y-full group-hover:translate-y-0 transition-transform duration-200 z-20">
            {product.sizes && product.sizes.length > 0 ? (
              <div className="flex items-center justify-center gap-1.5 flex-wrap">
                {product.sizes.slice(0, 5).map((sz) => (
                  <button
                    key={sz}
                    onClick={(e) => quickAddSize(sz, e)}
                    className="min-w-[32px] h-[24px] px-1.5 rounded-[3px] border border-[#434343] text-[11px] font-medium text-[#222222] bg-white hover:bg-black hover:text-white hover:border-black transition-colors"
                  >
                    {sz}
                  </button>
                ))}
              </div>
            ) : (
              <button
                onClick={(e) => quickAddSize('One Size', e)}
                className="w-full py-1.5 text-[#222222] text-[12px] font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 hover:text-black"
              >
                <ShoppingBag size={13} /> ADD TO BAG
              </button>
            )}
          </div>
        )}
      </Link>

      {/* Sapphire .tile-body */}
      <div className="pt-2.5 pb-3 px-1 flex flex-col gap-[3px]">
        <Link href={`/products/${product.slug}`} className="hover:underline">
          <h3 className="text-[13px] md:text-[14px] font-medium leading-[16px] text-[#222222] uppercase line-clamp-1">
            {product.name}
          </h3>
        </Link>
        <p className="text-[11px] md:text-[12px] font-normal leading-[16px] text-[#696969] uppercase line-clamp-1 mb-[3px]">
          {categoryLabel}
        </p>
        <div className="flex items-center gap-2">
          <span className={`text-[14px] font-medium leading-[16px] ${isDiscounted ? 'text-[#d22b2b]' : 'text-black'}`}>
            Rs.{product.price.toLocaleString()}
          </span>
          {isDiscounted && (
            <span className="text-[12px] text-[#999999] line-through">
              Rs.{product.comparePrice!.toLocaleString()}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
