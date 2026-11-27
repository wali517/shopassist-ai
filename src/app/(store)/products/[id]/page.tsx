'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Heart, Minus, Plus, Ruler, X } from 'lucide-react';
import Breadcrumb from '@/components/store/Breadcrumb';
import ProductGrid from '@/components/store/ProductGrid';
import SafeImage from '@/components/ui/SafeImage';
import { useCart, useWishlist } from '@/components/providers/Providers';
import type { StoreProductCardData } from '@/components/store/ProductCard';
import { subscribeStoreSync } from '@/lib/sync';
import toast from 'react-hot-toast';

interface ProductDetail extends StoreProductCardData {
  description?: string;
  shortDescription?: string;
  material?: string;
  careInstructions?: string;
  modelInfo?: string;
  subcategory?: string;
  sku?: string;
  stock?: number;
  rating?: number;
  reviewCount?: number;
  soldCount?: number;
}

const SIZE_CHART_ROWS = [
  { size: 'XS', chest: '18"', shoulder: '14"', length: '36"' },
  { size: 'S', chest: '19"', shoulder: '14.5"', length: '37"' },
  { size: 'M', chest: '20.5"', shoulder: '15.25"', length: '38"' },
  { size: 'L', chest: '22"', shoulder: '16"', length: '39"' },
  { size: 'XL', chest: '23.5"', shoulder: '16.75"', length: '40"' },
];

export default function ProductDetailPage() {
  const params = useParams<{ id: string }>();
  const productIdOrSlug = params?.id || '';

  const { addItem, openCart } = useCart();
  const { toggleWishlist, isWishlisted } = useWishlist();

  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [related, setRelated] = useState<StoreProductCardData[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [qty, setQty] = useState(1);
  const [activeTab, setActiveTab] = useState<'DETAILS' | 'DESCRIPTION' | 'SIZE GUIDE'>('DETAILS');
  const [showSizeGuide, setShowSizeGuide] = useState(false);

  const loadProduct = React.useCallback(async () => {
    if (!productIdOrSlug) return;
    try {
      const res = await fetch(`/api/products/${encodeURIComponent(productIdOrSlug)}`, {
        cache: 'no-store',
      });
      const json = await res.json();
      if (json.success && json.data) {
        const prod = json.data as ProductDetail;
        setProduct(prod);
        setSelectedSize((prev) =>
          prev && prod.sizes?.includes(prev) ? prev : prod.sizes?.[0] || 'Standard'
        );
        setSelectedColor((prev) =>
          prev && prod.colors?.includes(prev) ? prev : prod.colors?.[0] || 'Default'
        );

        const catSlug =
          typeof prod.category === 'object' ? prod.category?.slug : prod.category;
        const relRes = await fetch(
          `/api/products?${catSlug ? `category=${catSlug}&` : ''}limit=5`,
          { cache: 'no-store' }
        );
        const relJson = await relRes.json();
        if (relJson.success) {
          setRelated(
            (relJson.data || [])
              .filter((r: StoreProductCardData) => r._id !== prod._id)
              .slice(0, 4)
          );
        }
      } else {
        setProduct(null);
      }
    } catch {
      setProduct(null);
    } finally {
      setLoading(false);
    }
  }, [productIdOrSlug]);

  useEffect(() => {
    void Promise.resolve().then(() => {
      setLoading(true);
      return loadProduct();
    });
    return subscribeStoreSync((topic) => {
      if (topic === 'all' || topic === 'products') {
        void loadProduct();
      }
    });
  }, [loadProduct]);

  if (loading) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 md:px-10 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-pulse">
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-1">
            <div className="aspect-[5/6] bg-neutral-100" />
            <div className="aspect-[5/6] bg-neutral-100" />
          </div>
          <div className="lg:col-span-4 space-y-4">
            <div className="h-6 bg-neutral-100 w-3/4" />
            <div className="h-5 bg-neutral-100 w-1/3" />
            <div className="h-10 bg-neutral-100 w-full mt-6" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-[1440px] mx-auto px-6 py-24 text-center">
        <h1 className="text-[20px] font-semibold uppercase tracking-[0.12em] text-black">
          Product Not Found
        </h1>
        <p className="text-[13px] text-neutral-500 mt-2 mb-6">
          This piece may no longer be available in our active collection.
        </p>
        <Link
          href="/products"
          className="inline-block px-7 py-3 rounded-[10px] bg-black text-white text-[11px] font-semibold uppercase tracking-[0.14em]"
        >
          Browse Collection
        </Link>
      </div>
    );
  }

  const pid = product._id || product.slug;
  const wishlisted = isWishlisted(pid);
  const categoryName =
    typeof product.category === 'object' ? product.category?.name : 'Collection';
  const categorySlug =
    typeof product.category === 'object' ? product.category?.slug : 'ready-to-wear';

  const discountPct =
    product.comparePrice && product.comparePrice > product.price
      ? Math.round(((product.comparePrice - product.price) / product.comparePrice) * 100)
      : 0;

  const images =
    product.images && product.images.length > 0
      ? product.images
      : ['https://pk.sapphireonline.pk/dw/image/v2/BKSB_PRD/on/demandware.static/-/Sites-sapphire-master-catalog/default/dwc6466b5c/images/Nov26/campaign/3PCCRSV9122S_999_2.jpg?sw=1000&sh=1200'];

  const isOutOfStock = typeof product.stock === 'number' && product.stock <= 0;

  const handleAddToBag = () => {
    if (isOutOfStock) return;
    addItem({
      id: `${pid}-${selectedSize}-${selectedColor}`,
      productId: product._id || product.slug,
      slug: product.slug,
      sku: product.sku,
      name: product.name,
      price: product.price,
      compareAtPrice: product.comparePrice,
      image: images[0],
      size: selectedSize || product.sizes?.[0] || 'Standard',
      color: selectedColor || product.colors?.[0] || 'Default',
      quantity: qty,
    });
    toast.success(`Added ${product.name} to Bag`);
    openCart();
  };

  return (
    <div className="bg-white pb-16">
      <div className="max-w-[1440px] mx-auto px-4 md:px-10">
        {/* Sapphire Breadcrumb: Home > Woman > Category > Product */}
        <Breadcrumb
          items={[
            { label: 'Woman', href: '/products' },
            ...(categoryName
              ? [{ label: categoryName, href: `/category/${categorySlug}` }]
              : []),
            { label: product.name },
          ]}
        />

        {/* Main 12-Column Layout: Left 8-col 2-Up Full-Bleed Photo Grid | Right 4-col Sticky Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 pt-4">
          {/* Left 66% — 2-Column 5:6 Full-Bleed Sapphire Photo Grid */}
          <div className="lg:col-span-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
              {images.map((src, idx) => (
                <div
                  key={`${src}-${idx}`}
                  className="relative aspect-[5/6] bg-[#f5f5f5] overflow-hidden"
                >
                  <SafeImage
                    src={src}
                    alt={`${product.name} — view ${idx + 1}`}
                    className="w-full h-full object-cover object-top"
                  />

                  {/* Tile 0 Bottom-Left "GET THE LOOK" pill matching live Sapphire PDP */}
                  {idx === 0 && (
                    <a
                      href="#complete-the-look"
                      className="absolute bottom-3 left-3 px-3 py-1.5 rounded-full bg-black/75 text-white text-[10px] font-semibold uppercase tracking-[0.12em] hover:bg-black transition-colors"
                    >
                      GET THE LOOK
                    </a>
                  )}

                  {/* Tile 1 Top-Right Badge matching live Sapphire PDP */}
                  {(idx === 1 || (images.length === 1 && idx === 0)) && product.badge && (
                    <span
                      className={`absolute top-3 right-3 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] ${
                        discountPct > 0
                          ? 'bg-[#d22b2b] text-white'
                          : 'bg-white/95 text-black border border-[#e5e5e5]'
                      }`}
                    >
                      {product.badge}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Right 33% Sticky Sapphire Buy Column */}
          <div className="lg:col-span-4 lg:sticky lg:top-[84px] lg:self-start space-y-5 pt-2">
            {/* Title + Wishlist Heart */}
            <div className="flex items-start justify-between gap-3">
              <div>
                {product.subcategory && (
                  <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-neutral-500 mb-1">
                    {product.subcategory}
                  </p>
                )}
                <h1 className="text-[17px] font-semibold uppercase tracking-[0.04em] text-[#222] leading-snug">
                  {product.name}
                </h1>
              </div>

              <button
                type="button"
                onClick={() => {
                  toggleWishlist(pid);
                  toast.success(wishlisted ? 'Removed from Wishlist' : 'Saved to Wishlist');
                }}
                aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                className="p-2 rounded-full border border-[#ececec] hover:border-black transition-colors cursor-pointer shrink-0"
              >
                <Heart
                  className={`w-4 h-4 ${
                    wishlisted ? 'fill-red-600 text-red-600' : 'text-black'
                  }`}
                />
              </button>
            </div>

            {/* Price & SKU */}
            <div>
              <div className="flex items-baseline gap-2.5">
                <span
                  className={`text-[18px] font-semibold ${
                    discountPct > 0 ? 'text-[#d22b2b]' : 'text-black'
                  }`}
                >
                  Rs.{product.price.toLocaleString()}
                </span>
                {discountPct > 0 && product.comparePrice && (
                  <>
                    <span className="text-[14px] text-neutral-400 line-through">
                      Rs.{product.comparePrice.toLocaleString()}
                    </span>
                    <span className="text-[11px] font-semibold text-[#d22b2b] uppercase">
                      Save {discountPct}%
                    </span>
                  </>
                )}
              </div>
              {product.sku && (
                <p className="text-[10px] uppercase tracking-[0.08em] text-[#696464] mt-1">
                  SKU: {product.sku}
                </p>
              )}
            </div>

            {/* Color Indicator */}
            {product.colors && product.colors.length > 0 && (
              <div className="pt-1 border-t border-[#efefef]">
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#222] mb-2">
                  Color: <span className="font-normal text-neutral-600">{selectedColor}</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {product.colors.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setSelectedColor(c)}
                      className={`px-3 py-1 rounded-[4px] border text-[11px] transition-colors cursor-pointer ${
                        selectedColor === c
                          ? 'border-black bg-[#fafafa] font-semibold text-black'
                          : 'border-[#e5e5e5] text-neutral-600 hover:border-black'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Size Pills (50x26px Sapphire style) + SIZE CHART */}
            {product.sizes && product.sizes.length > 0 && (
              <div className="pt-2">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#222]">
                    Size: <span className="font-normal text-neutral-600">{selectedSize}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowSizeGuide(true)}
                    className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-black underline hover:opacity-70 cursor-pointer"
                  >
                    <Ruler className="w-3.5 h-3.5" />
                    Size Chart
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {product.sizes.map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setSelectedSize(size)}
                      className={`min-w-[50px] h-[28px] px-3 rounded-[4px] border text-[11px] font-medium transition-colors cursor-pointer ${
                        selectedSize === size
                          ? 'bg-black text-white border-black'
                          : 'bg-white text-black border-[#d4d4d4] hover:border-black'
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Quantity & Stock */}
            <div className="flex items-center justify-between pt-2">
              <div className="flex items-center border border-[#d4d4d4] rounded-[8px] h-[38px]">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="px-3 h-full text-black hover:bg-neutral-50 cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="px-3 text-[12px] font-semibold text-black">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(10, q + 1))}
                  aria-label="Increase quantity"
                  className="px-3 h-full text-black hover:bg-neutral-50 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <span
                className={`text-[11px] font-semibold uppercase tracking-[0.06em] ${
                  isOutOfStock ? 'text-red-600' : 'text-emerald-700'
                }`}
              >
                {isOutOfStock ? 'Out of Stock' : 'In Stock & Ready to Ship'}
              </span>
            </div>

            {/* Solid Black ADD TO BAG CTA */}
            <button
              type="button"
              disabled={isOutOfStock}
              onClick={handleAddToBag}
              className="w-full h-[42px] rounded-[10px] bg-black text-white text-[12px] font-semibold uppercase tracking-[0.14em] hover:bg-neutral-800 transition-colors cursor-pointer disabled:bg-neutral-300"
            >
              {isOutOfStock ? 'SOLD OUT' : 'ADD TO BAG'}
            </button>

            {/* 3 Sapphire Horizontal Inline Tabs: DETAILS | DESCRIPTION | SIZE GUIDE */}
            <div className="pt-4 border-t border-[#efefef]">
              <div className="flex items-center border-b border-[#e5e5e5] gap-5">
                {(['DETAILS', 'DESCRIPTION', 'SIZE GUIDE'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveTab(tab)}
                    className={`pb-2.5 text-[11px] font-semibold uppercase tracking-[0.1em] border-b-2 transition-colors cursor-pointer ${
                      activeTab === tab
                        ? 'text-black border-black'
                        : 'text-neutral-400 border-transparent hover:text-black'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              <div className="pt-4 text-[12px] leading-relaxed text-[#555]">
                {activeTab === 'DETAILS' && (
                  <ul className="space-y-2">
                    {product.material && (
                      <li>
                        <span className="font-semibold text-black">Fabric / Notes: </span>
                        {product.material}
                      </li>
                    )}
                    {product.shortDescription && (
                      <li>
                        <span className="font-semibold text-black">Highlight: </span>
                        {product.shortDescription}
                      </li>
                    )}
                    {product.modelInfo && (
                      <li>
                        <span className="font-semibold text-black">Fit &amp; Sizing: </span>
                        {product.modelInfo}
                      </li>
                    )}
                    {product.careInstructions && (
                      <li>
                        <span className="font-semibold text-black">Care: </span>
                        {product.careInstructions}
                      </li>
                    )}
                  </ul>
                )}

                {activeTab === 'DESCRIPTION' && (
                  <p>{product.description || product.shortDescription}</p>
                )}

                {activeTab === 'SIZE GUIDE' && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[11px] border-collapse">
                      <thead>
                        <tr className="border-b border-[#e5e5e5] text-black">
                          <th className="py-1.5 font-semibold">Size</th>
                          <th className="py-1.5 font-semibold">Chest</th>
                          <th className="py-1.5 font-semibold">Shoulder</th>
                          <th className="py-1.5 font-semibold">Length</th>
                        </tr>
                      </thead>
                      <tbody>
                        {SIZE_CHART_ROWS.map((r) => (
                          <tr key={r.size} className="border-b border-[#f3f3f3]">
                            <td className="py-1.5 font-semibold text-black">{r.size}</td>
                            <td className="py-1.5">{r.chest}</td>
                            <td className="py-1.5">{r.shoulder}</td>
                            <td className="py-1.5">{r.length}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Complete The Look / Related Grid */}
        {related.length > 0 && (
          <section id="complete-the-look" className="mt-16 pt-12 border-t border-[#efefef]">
            <h2 className="text-[20px] md:text-[26px] font-semibold uppercase tracking-[0.14em] text-center text-black mb-8">
              YOU MAY ALSO LIKE
            </h2>
            <ProductGrid products={related} columns={4} />
          </section>
        )}
      </div>

      {/* Size Chart Modal */}
      {showSizeGuide && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/55"
          onClick={() => setShowSizeGuide(false)}
        >
          <div
            className="bg-white w-full max-w-[460px] rounded-[12px] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#efefef]">
              <h3 className="text-[13px] font-semibold uppercase tracking-[0.12em] text-black">
                Size Chart (Inches)
              </h3>
              <button
                type="button"
                onClick={() => setShowSizeGuide(false)}
                aria-label="Close size chart"
                className="p-1 rounded-full hover:bg-neutral-100 text-black cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-[12px]">
                <thead>
                  <tr className="border-b border-[#e5e5e5] text-black">
                    <th className="py-2 font-semibold">Size</th>
                    <th className="py-2 font-semibold">Chest</th>
                    <th className="py-2 font-semibold">Shoulder</th>
                    <th className="py-2 font-semibold">Length</th>
                  </tr>
                </thead>
                <tbody>
                  {SIZE_CHART_ROWS.map((row) => (
                    <tr key={row.size} className="border-b border-[#f3f3f3]">
                      <td className="py-2 font-semibold text-black">{row.size}</td>
                      <td className="py-2 text-neutral-600">{row.chest}</td>
                      <td className="py-2 text-neutral-600">{row.shoulder}</td>
                      <td className="py-2 text-neutral-600">{row.length}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
