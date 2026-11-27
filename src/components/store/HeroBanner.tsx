'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import SafeImage from '@/components/ui/SafeImage';
import { useStoreData } from '@/components/providers/Providers';

export default function HeroBanner() {
  const { storefront } = useStoreData();
  const slides = storefront?.heroSlides || [];
  const [idx, setIdx] = useState(0);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const slideCount = slides.length;
  const activeIdx = slideCount > 0 ? idx % slideCount : 0;

  const next = useCallback(() => {
    if (slideCount > 0) setIdx((i) => (i + 1) % slideCount);
  }, [slideCount]);

  const prev = useCallback(() => {
    if (slideCount > 0) setIdx((i) => (i - 1 + slideCount) % slideCount);
  }, [slideCount]);

  useEffect(() => {
    if (slideCount <= 1) return;
    const timer = setInterval(next, 6000);
    return () => clearInterval(timer);
  }, [next, slideCount]);

  if (slides.length === 0) {
    return (
      <section
        className="relative w-full overflow-hidden bg-[#1a1a1a] h-[100svh] min-h-[580px] max-h-[844px] md:h-[734px] lg:h-[820px] animate-pulse"
        aria-label="Featured Collections"
      />
    );
  }

  return (
    <section
      className="relative w-full overflow-hidden bg-black h-[100svh] min-h-[580px] max-h-[844px] md:h-[734px] lg:h-[820px]"
      aria-label="Featured Collections"
    >
      {slides.map((s, i) => (
        <div
          key={s.id}
          className={`absolute inset-0 transition-opacity duration-700 ${
            i === activeIdx ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
          }`}
        >
          <SafeImage
            src={isMobile ? s.mobileImage : s.image}
            alt={s.heading.replace('\n', ' ')}
            className="w-full h-full object-cover object-center"
          />

          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/30" />

          <div className="absolute inset-x-0 bottom-0 z-10 pb-[64px] md:pb-[104px] px-8 md:px-6 text-center text-white">
            <h1 className="hero-text-shadow text-[24px] md:text-[38px] font-medium uppercase leading-[30px] md:leading-[44px] tracking-[0.04em] whitespace-pre-line mb-3">
              {s.heading}
            </h1>
            <div className="flex items-center justify-center gap-8 md:gap-[50px] flex-wrap">
              {s.links.map((link) => (
                <Link
                  key={link.label}
                  href={link.href}
                  className="hero-text-shadow text-[15px] md:text-[21px] font-normal uppercase tracking-[0.06em] text-white hover:underline underline-offset-4 transition-all"
                >
                  {link.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      ))}

      {slides.length > 1 && (
        <>
          <button
            onClick={prev}
            aria-label="Previous slide"
            className="hidden md:flex absolute left-6 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/15 hover:bg-white/30 backdrop-blur-sm text-white items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronLeft size={20} />
          </button>
          <button
            onClick={next}
            aria-label="Next slide"
            className="hidden md:flex absolute right-6 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/15 hover:bg-white/30 backdrop-blur-sm text-white items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronRight size={20} />
          </button>

          <div className="hidden md:flex absolute bottom-6 left-1/2 -translate-x-1/2 z-20 items-center gap-2">
            {slides.map((s, i) => (
              <button
                key={s.id}
                onClick={() => setIdx(i)}
                aria-label={`Slide ${i + 1}`}
                className={`h-[3px] transition-all duration-300 cursor-pointer ${
                  i === activeIdx ? 'w-10 bg-white' : 'w-5 bg-white/40 hover:bg-white/70'
                }`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
