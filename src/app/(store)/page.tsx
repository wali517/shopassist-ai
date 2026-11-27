'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, ChevronUp, ChevronDown, ShoppingBag, X } from 'lucide-react';
import HeroBanner from '@/components/store/HeroBanner';
import ProductCard, { StoreProductCardData } from '@/components/store/ProductCard';
import SafeImage from '@/components/ui/SafeImage';
import { useCart, useStoreData, type StorefrontContentData } from '@/components/providers/Providers';
import { subscribeStoreSync } from '@/lib/sync';
import toast from 'react-hot-toast';

type InspirationLook = StorefrontContentData['inspirationLooks'][number];

export default function StoreHomePage() {
  const newInTrackRef = useRef<HTMLDivElement>(null);
  const trendingTrackRef = useRef<HTMLDivElement>(null);
  const { addItem, openCart } = useCart();
  const { categories: liveCategories, storefront } = useStoreData();

  const [newInProgress, setNewInProgress] = useState(0);
  const [verticalIdx, setVerticalIdx] = useState(0);
  const [activeTab, setActiveTab] = useState<string>('ready-to-wear');
  const [trendingMap, setTrendingMap] = useState<Record<string, StoreProductCardData[]>>({});
  const [inspoIdx, setInspoIdx] = useState(0);
  const [isMobile, setIsMobile] = useState(false);
  const [quickLook, setQuickLook] = useState<InspirationLook | null>(null);
  const [quickLookSize, setQuickLookSize] = useState<string>('');

  const newInCards = storefront?.newInCards || [];
  const verticalShowcase = storefront?.verticalShowcase || [];
  const trendGrid = storefront?.trendGrid || [];
  const baseTabs = storefront?.trendingTabs || [];
  const inspirationLooks = storefront?.inspirationLooks || [];
  const serviceBar = storefront?.serviceBar || [];

  const extraCategoryTabs = liveCategories
    .filter((c) => !['ready-to-wear', 'unstitched', 'west'].includes(c.slug))
    .map((c) => ({ key: c.slug, label: c.name.toUpperCase() }));

  const allTrendingTabs = [...baseTabs, ...extraCategoryTabs];

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const loadLiveCatalog = useCallback(async () => {
    try {
      const [rtwRes, unsRes, westRes, comboRes] = await Promise.all([
        fetch('/api/products?category=ready-to-wear&limit=8', { cache: 'no-store' }),
        fetch('/api/products?category=unstitched&limit=8', { cache: 'no-store' }),
        fetch('/api/products?category=west&limit=8', { cache: 'no-store' }),
        fetch('/api/products?category=combo-picks&limit=8', { cache: 'no-store' }),
      ]);
      const [rtwJson, unsJson, westJson, comboJson] = await Promise.all([
        rtwRes.json(),
        unsRes.json(),
        westRes.json(),
        comboRes.json(),
      ]);

      setTrendingMap((prev) => ({
        ...prev,
        'ready-to-wear': rtwJson.data || [],
        unstitched: unsJson.data || [],
        west: westJson.data || [],
        'combo-picks': comboJson.data || [],
      }));
    } catch {
      // ignore offline error
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadLiveCatalog());
    return subscribeStoreSync((topic) => {
      if (topic === 'all' || topic === 'products' || topic === 'categories') {
        void loadLiveCatalog();
      }
    });
  }, [loadLiveCatalog]);

  const handleSelectTrendingTab = async (key: string) => {
    setActiveTab(key);
    if (!trendingMap[key]) {
      try {
        const res = await fetch(`/api/products?category=${encodeURIComponent(key)}&limit=8`, {
          cache: 'no-store',
        });
        const json = await res.json();
        setTrendingMap((prev) => ({ ...prev, [key]: json.data || [] }));
      } catch {
        setTrendingMap((prev) => ({ ...prev, [key]: [] }));
      }
    }
  };

  const handleNewInScroll = () => {
    const el = newInTrackRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    if (max <= 0) return;
    setNewInProgress(Math.min(1, Math.max(0, el.scrollLeft / max)));
  };

  const scrollTrack = (ref: React.RefObject<HTMLDivElement | null>, dir: -1 | 1) => {
    const el = ref.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(el.clientWidth * 0.72, 320), behavior: 'smooth' });
  };

  const activeVertical =
    verticalShowcase.length > 0 ? verticalShowcase[verticalIdx % verticalShowcase.length] : null;
  const activeTrending = trendingMap[activeTab] || [];
  const currentInspo =
    inspirationLooks.length > 0 ? inspirationLooks[inspoIdx % inspirationLooks.length] : null;

  return (
    <div className="bg-white">
      {/* FRAME 1: Hero Banner (100% from MongoDB StoreContent) */}
      <HeroBanner />

      {/* FRAME 2: NEW IN Horizontal Collection Carousel */}
      {newInCards.length > 0 && (
        <section className="w-full py-[56px] md:py-[72px] pl-4 md:pl-[36px] bg-white overflow-hidden">
          <div className="flex flex-col lg:flex-row lg:items-center gap-8 lg:gap-0">
            <div className="w-full lg:w-[28%] lg:pr-8 shrink-0">
              <h2 className="text-[28px] md:text-[32px] font-semibold uppercase tracking-[1px] leading-[1.2] text-black mb-4">
                NEW IN
              </h2>
              <p className="text-[13px] md:text-[14px] leading-[1.6] text-[#222222] max-w-[360px] mb-5">
                Refresh your wardrobe with this week&apos;s new arrivals. Discover the latest trends, collection highlights, and key pieces for the season.
              </p>
              <Link
                href="/products?sort=newest"
                className="inline-block text-[15px] md:text-[16px] font-normal uppercase text-black underline underline-offset-4 hover:opacity-70 transition-opacity"
              >
                SHOP NOW
              </Link>
            </div>

            <div className="w-full lg:w-[72%] relative min-w-0">
              <div
                ref={newInTrackRef}
                onScroll={handleNewInScroll}
                className="flex gap-0 overflow-x-auto scrollbar-hide snap-x snap-mandatory scroll-smooth"
              >
                {newInCards.map((card) => (
                  <Link
                    key={card.label}
                    href={card.href}
                    className="group shrink-0 w-[43%] sm:w-[36%] lg:w-1/3 snap-start block"
                  >
                    <div className="aspect-[483/597] bg-[#f5f5f5] overflow-hidden">
                      <SafeImage
                        src={card.image}
                        alt={card.label}
                        className="w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-105"
                        loading="lazy"
                      />
                    </div>
                    <p className="py-3.5 px-2 text-center text-[13px] md:text-[17px] font-semibold uppercase tracking-[1px] text-black leading-tight">
                      {card.label}
                    </p>
                  </Link>
                ))}
              </div>

              <div className="w-full h-[1px] bg-[#cac4d0] relative mt-2">
                <div
                  className="h-[2px] -top-[0.5px] relative bg-black transition-all duration-150"
                  style={{
                    width: '34%',
                    marginLeft: `${newInProgress * 66}%`,
                  }}
                />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* FRAME 3: Split Vertical Showcase Carousel */}
      {activeVertical && (
        <section className="w-full bg-white relative overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center">
            <div className="lg:col-span-8 h-[460px] sm:h-[560px] lg:h-[734px] bg-[#f5f5f5] overflow-hidden relative">
              <SafeImage
                src={isMobile ? activeVertical.mobileImage : activeVertical.image}
                alt={activeVertical.title}
                className="w-full h-full object-cover object-top transition-opacity duration-500"
              />
            </div>

            <div className="lg:col-span-4 py-10 px-6 md:px-10 lg:px-14 flex items-center justify-center relative">
              <div className="max-w-[330px] text-center lg:text-left">
                <h2 className="text-[28px] md:text-[40px] font-semibold uppercase tracking-[0.04em] leading-tight text-black mb-3">
                  {activeVertical.title}
                </h2>
                <p className="text-[14px] md:text-[16px] leading-[1.55] text-[#222222] mb-6">
                  {activeVertical.description}
                </p>

                <div className="flex items-center justify-center lg:justify-start gap-6 flex-wrap">
                  {activeVertical.links.map((l) => (
                    <Link
                      key={l.label}
                      href={l.href}
                      className="text-[13px] md:text-[15px] uppercase tracking-[0.08em] text-black underline underline-offset-4 hover:opacity-70 transition-opacity"
                    >
                      {l.label}
                    </Link>
                  ))}
                </div>
              </div>

              <div className="hidden lg:flex flex-col items-center gap-3 absolute right-8 top-1/2 -translate-y-1/2">
                <button
                  onClick={() =>
                    setVerticalIdx(
                      (i) => (i - 1 + verticalShowcase.length) % verticalShowcase.length
                    )
                  }
                  aria-label="Previous showcase"
                  className="p-1 text-black/60 hover:text-black cursor-pointer"
                >
                  <ChevronUp size={18} />
                </button>
                {verticalShowcase.map((item, i) => (
                  <button
                    key={item.id}
                    onClick={() => setVerticalIdx(i)}
                    aria-label={item.title}
                    className={`rounded-full transition-all cursor-pointer ${
                      i === verticalIdx
                        ? 'w-[10px] h-[10px] bg-black'
                        : 'w-[8px] h-[8px] bg-[#cac4d0] hover:bg-black/60'
                    }`}
                  />
                ))}
                <button
                  onClick={() => setVerticalIdx((i) => (i + 1) % verticalShowcase.length)}
                  aria-label="Next showcase"
                  className="p-1 text-black/60 hover:text-black cursor-pointer"
                >
                  <ChevronDown size={18} />
                </button>
              </div>
            </div>
          </div>

          <div className="flex lg:hidden justify-center gap-2 pb-6">
            {verticalShowcase.map((item, i) => (
              <button
                key={item.id}
                onClick={() => setVerticalIdx(i)}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider cursor-pointer ${
                  i === verticalIdx ? 'bg-black text-white' : 'bg-[#f3f3f3] text-[#555555]'
                }`}
              >
                {item.title}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* FRAME 4: Full-Bleed Editorial Trend Tiles (2x2) */}
      {trendGrid.length > 0 && (
        <section className="w-full pt-[48px] md:pt-[72px] bg-white">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-0">
            {trendGrid.map((tile) => (
              <Link
                key={tile.title}
                href={tile.href}
                className="group relative aspect-[720/745] overflow-hidden bg-[#f5f5f5] block"
              >
                <SafeImage
                  src={tile.image}
                  alt={tile.title}
                  className="w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-105"
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent" />
                <div className="absolute inset-0 flex flex-col items-center justify-center text-white text-center px-4">
                  <h3 className="hero-text-shadow text-[22px] md:text-[32px] font-semibold uppercase tracking-[0.08em]">
                    {tile.title}
                  </h3>
                  <span className="mt-2 inline-flex items-center gap-1.5 text-[12px] md:text-[13px] font-medium uppercase tracking-[0.14em] border-b border-white pb-0.5">
                    SHOP THE TREND <ChevronRight size={14} />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* FRAME 5: TRENDING Collection Product Carousel */}
      <section className="w-full pt-[64px] md:pt-[96px] bg-white">
        <div className="text-center px-4 mb-6 md:mb-8">
          <h2 className="text-[28px] md:text-[40px] font-semibold uppercase tracking-[0.04em] text-black mb-5 md:mb-6">
            TRENDING
          </h2>

          <div className="flex items-center justify-start md:justify-center gap-6 md:gap-[60px] overflow-x-auto scrollbar-hide border-b border-[#ececec] pb-0">
            {allTrendingTabs.map((t) => {
              const active = activeTab === t.key;
              return (
                <button
                  key={t.key}
                  onClick={() => handleSelectTrendingTab(t.key)}
                  className={`relative pb-3 text-[13px] md:text-[18px] uppercase whitespace-nowrap tracking-[0.06em] transition-colors cursor-pointer ${
                    active ? 'font-bold text-black' : 'font-normal text-[#565656] hover:text-black'
                  }`}
                >
                  {t.label}
                  {active && <span className="absolute left-0 right-0 bottom-0 h-[2px] bg-black" />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="relative px-2 md:px-6">
          <div
            ref={trendingTrackRef}
            className="grid grid-flow-col auto-cols-[50%] sm:auto-cols-[33.333%] lg:auto-cols-[25%] gap-x-[2px] md:gap-x-[4px] overflow-x-auto scrollbar-hide snap-x snap-mandatory scroll-smooth pb-2"
          >
            {activeTrending.map((prod) => (
              <div key={prod._id || prod.slug} className="snap-start">
                <ProductCard product={prod} />
              </div>
            ))}
          </div>

          <button
            onClick={() => scrollTrack(trendingTrackRef, -1)}
            aria-label="Previous trending products"
            className="hidden md:flex absolute left-3 top-[38%] -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white/90 hover:bg-white text-black items-center justify-center shadow border border-gray-200 cursor-pointer"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            onClick={() => scrollTrack(trendingTrackRef, 1)}
            aria-label="Next trending products"
            className="hidden md:flex absolute right-3 top-[38%] -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white/90 hover:bg-white text-black items-center justify-center shadow border border-gray-200 cursor-pointer"
          >
            <ChevronRight size={18} />
          </button>
        </div>

        <div className="flex justify-center mt-8">
          <Link
            href={
              activeTab === 'combo-picks'
                ? '/products?category=combo-picks'
                : `/category/${activeTab}`
            }
            className="px-10 py-3 rounded-[10px] border border-[#222222] text-[12px] font-semibold uppercase tracking-[0.14em] text-[#222222] hover:bg-black hover:text-white transition-colors"
          >
            VIEW ALL
          </Link>
        </div>
      </section>

      {/* FRAME 6: WORLD OF INSPIRATION */}
      {inspirationLooks.length > 0 && currentInspo && (
        <section className="w-full pt-[64px] md:pt-[100px] bg-white">
          <div className="text-center px-4 mb-8 md:mb-[56px]">
            <h2 className="text-[24px] md:text-[40px] font-semibold uppercase tracking-[3px] md:tracking-[4px] leading-tight text-black mb-2 md:mb-4">
              WORLD OF INSPIRATION
            </h2>
            <p className="text-[14px] md:text-[24px] font-light tracking-[0.96px] text-[#565656] uppercase">
              CLICK TO SHOP THE LOOKS YOU LOVE!
            </p>
          </div>

          <div className="flex flex-col lg:flex-row w-full">
            <div className="w-full lg:w-[25%] min-h-[200px] lg:min-h-[295px] bg-[#F9F9F9] flex flex-col items-center justify-center relative px-10 py-8 text-center">
              <button
                onClick={() =>
                  setInspoIdx(
                    (i) => (i - 1 + inspirationLooks.length) % inspirationLooks.length
                  )
                }
                aria-label="Previous look"
                className="absolute left-3 top-1/2 -translate-y-1/2 p-1.5 text-[#565656] hover:text-black cursor-pointer"
              >
                <ChevronDown size={18} />
              </button>
              <button
                onClick={() => setInspoIdx((i) => (i + 1) % inspirationLooks.length)}
                aria-label="Next look"
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-[#565656] hover:text-black cursor-pointer"
              >
                <ChevronUp size={18} />
              </button>

              <p className="text-[14px] font-light leading-relaxed text-[#222222] max-w-[260px]">
                {currentInspo.quote}
              </p>
              <Link
                href={currentInspo.href}
                className="mt-3 text-[13px] font-semibold text-black hover:underline"
              >
                {currentInspo.handle}
              </Link>
            </div>

            <div className="w-full lg:w-[75%] grid grid-cols-2 md:grid-cols-4 gap-[2px]">
              {inspirationLooks.map((card, i) => (
                <div
                  key={card.handle}
                  onMouseEnter={() => setInspoIdx(i)}
                  className="group relative aspect-square bg-[#f5f5f5] overflow-hidden"
                >
                  <Link href={card.href} className="block w-full h-full">
                    <SafeImage
                      src={card.image}
                      alt={card.handle}
                      className="w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-105"
                      loading="lazy"
                    />
                  </Link>
                  <button
                    type="button"
                    aria-label={`Quick view ${card.productName}`}
                    onClick={() => {
                      setQuickLook(card);
                      setQuickLookSize(card.sizes[0] || 'S');
                    }}
                    className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-black/55 hover:bg-black text-white flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ShoppingBag size={14} />
                  </button>
                  <Link
                    href={card.href}
                    className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-sm text-white text-[11px] font-medium hover:bg-black/70 transition-colors"
                  >
                    {card.handle}
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* FRAME 7: Service Icons Bar */}
      {serviceBar.length > 0 && (
        <section className="w-full mt-[40px] bg-[#F9F9F9] py-4 px-3 md:px-12">
          <div className="max-w-[1400px] mx-auto grid grid-cols-3 gap-3 md:gap-6 text-center">
            {serviceBar.map((srv) => (
              <Link
                key={srv.label}
                href={srv.href}
                className="flex flex-col items-center justify-center py-2 hover:opacity-75 transition-opacity"
              >
                <SafeImage
                  src={srv.icon}
                  alt={srv.label}
                  className="w-9 h-9 md:w-10 md:h-10 object-contain mb-2"
                />
                <span className="text-[11px] md:text-[14px] font-normal uppercase tracking-[0.5px] text-[#222222]">
                  {srv.label}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* World of Inspiration Quick View Modal */}
      {quickLook && (
        <div
          id="quickViewModal"
          className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/55 backdrop-blur-[1px]"
          onClick={() => setQuickLook(null)}
        >
          <div
            className="bg-white w-full max-w-[680px] rounded-[12px] overflow-hidden shadow-2xl grid grid-cols-1 sm:grid-cols-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="aspect-[5/6] bg-[#f5f5f5] overflow-hidden">
              <SafeImage
                src={quickLook.image}
                alt={quickLook.productName}
                className="w-full h-full object-cover object-top"
              />
            </div>

            <div className="p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.12em] text-neutral-500">
                      Shop The Look • {quickLook.handle}
                    </p>
                    <h3 className="text-[15px] font-semibold uppercase tracking-[0.04em] text-[#222] mt-1">
                      {quickLook.productName}
                    </h3>
                  </div>
                  <button
                    type="button"
                    aria-label="Close quick view"
                    onClick={() => setQuickLook(null)}
                    className="p-1 rounded-full hover:bg-neutral-100 text-black cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-[16px] font-semibold text-black mt-3">
                  Rs.{quickLook.price.toLocaleString()}
                </p>
                <p className="text-[11px] text-[#696464] mt-1">SKU: {quickLook.sku}</p>

                <div className="mt-5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#222] mb-2">
                    Select Size
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {quickLook.sizes.map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setQuickLookSize(sz)}
                        className={`min-w-[50px] h-[28px] px-3 rounded-[4px] border text-[11px] font-medium transition-colors cursor-pointer ${
                          quickLookSize === sz
                            ? 'bg-black text-white border-black'
                            : 'bg-white text-black border-[#d4d4d4] hover:border-black'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 pt-6">
                <button
                  type="button"
                  onClick={() => {
                    const size = quickLookSize || quickLook.sizes[0] || 'S';
                    addItem({
                      id: `${quickLook.productSlug}-${size}-${quickLook.color}`,
                      productId: quickLook.sku,
                      slug: quickLook.productSlug,
                      sku: quickLook.sku,
                      name: quickLook.productName,
                      price: quickLook.price,
                      image: quickLook.image,
                      size,
                      color: quickLook.color,
                      quantity: 1,
                    });
                    toast.success(`Added ${quickLook.productName} to Bag`);
                    setQuickLook(null);
                    openCart();
                  }}
                  className="w-full h-[40px] rounded-[10px] bg-black text-white text-[11px] font-semibold uppercase tracking-[0.14em] hover:bg-neutral-800 transition-colors cursor-pointer"
                >
                  ADD TO BAG
                </button>
                <Link
                  href={quickLook.href}
                  onClick={() => setQuickLook(null)}
                  className="block w-full text-center py-2 text-[11px] uppercase tracking-[0.1em] text-neutral-600 hover:text-black underline"
                >
                  View Full Details
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
