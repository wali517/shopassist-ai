'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
  X,
  Search,
  User,
  ShoppingBag,
  ChevronRight,
} from 'lucide-react';
import SafeImage from '@/components/ui/SafeImage';
import Logo from '@/components/brand/Logo';
import { BRAND } from '@/lib/brand';
import { useCart, useSearch, useStoreData } from '@/components/providers/Providers';
import { getTabSession, type TabAuthSession } from '@/lib/tabAuth';

export default function Header() {
  const pathname = usePathname();
  const isHomePage = pathname === '/';

  const { data: session } = useSession();
  const { itemCount, openCart } = useCart();
  const { openSearch } = useSearch();
  const {
    categories: liveCategories,
    storefront,
    isAdmin,
  } = useStoreData();

  const [tabAuth, setTabAuth] = useState<TabAuthSession | null>(null);
  const [scrollY, setScrollY] = useState(0);
  const [scrollDir, setScrollDir] = useState<'up' | 'down'>('up');
  const prevScrollY = useRef(0);

  const [menuOpen, setMenuOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'WOMAN' | 'FRAGRANCES' | 'THE EDIT'>('WOMAN');
  const [expandedCat, setExpandedCat] = useState<string>('READY TO WEAR');

  useEffect(() => {
    Promise.resolve().then(() => setTabAuth(getTabSession()));
  }, [pathname, session, isAdmin]);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY || 0;
      const prev = prevScrollY.current;
      if (Math.abs(y - prev) >= 6) {
        setScrollDir(y > prev && y > 60 ? 'down' : 'up');
        prevScrollY.current = y;
      }
      setScrollY(y);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const logoUrl = storefront?.logoUrl || '';
  const hasCustomExternalLogo =
    Boolean(logoUrl) &&
    !logoUrl.includes('sapphire-logo') &&
    logoUrl !== '/shopassist-logo.svg';
  const topLinks = storefront?.headerTopLinks || [];
  const activeTabGroup = storefront?.drawerTabs?.find((g) => g.tab === drawerTab);
  const baseDrawerItems = activeTabGroup?.items || [];
  const editSpotlights = storefront?.editSpotlights || [];

  const existingDrawerSlugs = new Set(
    (storefront?.drawerTabs || []).flatMap((g) =>
      g.items
        .map((item) => {
          const m = item.href.match(/\/category\/([a-z0-9-]+)/i);
          return m ? m[1].toLowerCase() : '';
        })
        .filter(Boolean)
    )
  );
  const customAdminCategories = liveCategories
    .filter((c) => !existingDrawerSlugs.has(c.slug.toLowerCase()))
    .map((c) => ({
      label: c.name.toUpperCase(),
      href: `/category/${c.slug}`,
      sublinks: undefined,
    }));

  const drawerItems =
    drawerTab === 'WOMAN' ? [...baseDrawerItems, ...customAdminCategories] : baseDrawerItems;

  const atHeroTop = isHomePage && scrollY <= 20;
  const hiddenOnScrollDown =
    isHomePage && scrollY > 60 && scrollDir === 'down' && !menuOpen;
  const useLightText = atHeroTop && !menuOpen;

  // Authentication inside a browser tab is active ONLY when that tab holds a matching sessionStorage marker
  const isSignedIn = Boolean(tabAuth && (tabAuth.role === 'admin' ? isAdmin : session?.user));
  const signedInRole = isSignedIn ? tabAuth?.role || null : null;

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          hiddenOnScrollDown ? '-translate-y-full pointer-events-none' : 'translate-y-0'
        } ${
          useLightText
            ? 'bg-transparent text-white'
            : 'bg-white text-black border-b border-[#efefef]'
        }`}
      >
        <div className="max-w-[1440px] mx-auto px-4 md:px-10">
          <div
            className={`flex items-center justify-between transition-all duration-200 ${
              useLightText ? 'h-[62px] md:h-[74px]' : 'h-[62px]'
            }`}
          >
            {/* Left Cluster: Hamburger + Logo from MongoDB */}
            <div className="flex items-center gap-4 md:gap-5">
              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                aria-label="Open navigation menu"
                className="p-1 -ml-1 hover:opacity-75 transition-opacity cursor-pointer"
              >
                <svg
                  className="w-[22px] h-[19px]"
                  viewBox="0 0 47 40"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                >
                  <line x1="2" y1="6" x2="45" y2="6" />
                  <line x1="2" y1="20" x2="45" y2="20" />
                  <line x1="2" y1="34" x2="45" y2="34" />
                </svg>
              </button>

              <Link href="/" aria-label={`${BRAND.name} Home`} className="block shrink-0">
                {hasCustomExternalLogo ? (
                  <SafeImage
                    src={logoUrl}
                    alt={BRAND.name}
                    className={`transition-all duration-200 w-auto ${
                      useLightText
                        ? 'h-[20px] md:h-[24px] brightness-0 invert'
                        : 'h-[18px] md:h-[21px] max-w-[160px]'
                    }`}
                  />
                ) : (
                  <Logo tone={useLightText ? 'light' : 'dark'} size="sm" href={null} />
                )}
              </Link>
            </div>

            {/* Right Cluster: STRICTLY 3 ICONS — Search, Account, Bag */}
            <div className="flex items-center gap-4 md:gap-5">
              <button
                type="button"
                onClick={openSearch}
                aria-label="Search"
                className="p-1 hover:opacity-70 transition-opacity cursor-pointer"
              >
                <Search className="w-[19px] h-[19px] stroke-[1.75]" />
              </button>

              <Link
                href={isSignedIn ? (signedInRole === 'admin' ? '/admin/dashboard' : '/account') : '/auth/login'}
                aria-label="Account"
                className="relative p-1 hover:opacity-70 transition-opacity cursor-pointer"
              >
                <User className="w-[19px] h-[19px] stroke-[1.75]" />
                {isSignedIn && (
                  <span
                    className={`absolute top-0.5 right-0.5 w-2 h-2 rounded-full ${
                      signedInRole === 'admin' ? 'bg-amber-400' : 'bg-emerald-500'
                    }`}
                  />
                )}
              </Link>

              <button
                type="button"
                onClick={openCart}
                aria-label="Shopping Bag"
                className="relative p-1 hover:opacity-70 transition-opacity cursor-pointer"
              >
                <ShoppingBag className="w-[19px] h-[19px] stroke-[1.75]" />
                {itemCount > 0 && (
                  <span
                    className={`absolute -top-1 -right-1.5 min-w-[17px] h-[17px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center ${
                      useLightText ? 'bg-white text-black' : 'bg-black text-white'
                    }`}
                  >
                    {itemCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Secondary Desktop Row on Home Top State Only (From MongoDB) */}
          {useLightText && topLinks.length > 0 && (
            <nav
              aria-label="Primary Categories"
              className="hidden md:flex items-center gap-7 pb-3 pt-0.5"
            >
              {topLinks.map((lnk) => (
                <Link
                  key={lnk.label}
                  href={lnk.href}
                  className={`text-[12px] font-medium tracking-[0.12em] uppercase text-white border-b-[1.5px] pb-1 transition-all ${
                    lnk.underlined
                      ? 'border-white hover:opacity-80'
                      : 'text-white/95 border-transparent hover:border-white'
                  }`}
                >
                  {lnk.label}
                </Link>
              ))}
            </nav>
          )}
        </div>
      </header>

      {!isHomePage && <div className="h-[62px]" aria-hidden="true" />}

      {/* ==================== LEFT NAVIGATION DRAWER ==================== */}
      {menuOpen && (
        <div className="fixed inset-0 z-[80] flex">
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-[1px]"
            onClick={() => setMenuOpen(false)}
          />
          <aside className="relative z-10 w-full max-w-[390px] sm:max-w-[440px] bg-white h-full flex flex-col shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#ececec]">
              <Link href="/" onClick={() => setMenuOpen(false)} aria-label={`${BRAND.name} Home`} className="shrink-0">
                {hasCustomExternalLogo ? (
                  <SafeImage src={logoUrl} alt={BRAND.name} className="h-[19px] w-auto" />
                ) : (
                  <Logo tone="dark" size="sm" href={null} />
                )}
              </Link>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-1.5 rounded-full hover:bg-neutral-100 text-black cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 border-b border-[#ececec] bg-[#fafafa]">
              {(['WOMAN', 'FRAGRANCES', 'THE EDIT'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setDrawerTab(tab);
                    const grp = storefront?.drawerTabs?.find((g) => g.tab === tab);
                    const firstSub = grp?.items?.find((c) => c.sublinks && c.sublinks.length > 0)?.label || '';
                    setExpandedCat(firstSub);
                  }}
                  className={`py-3.5 text-[11px] font-semibold tracking-[0.1em] uppercase transition-colors cursor-pointer ${
                    drawerTab === tab
                      ? 'bg-white text-black border-b-2 border-black'
                      : 'text-neutral-500 hover:text-black'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-1">
              {drawerItems.map((cat) => {
                const isExpanded = expandedCat === cat.label;
                return (
                  <div key={cat.label} className="border-b border-[#f2f2f2] last:border-b-0 py-2">
                    <div className="flex items-center justify-between">
                      <Link
                        href={cat.href}
                        onClick={() => setMenuOpen(false)}
                        className="text-[13px] font-medium tracking-[0.06em] uppercase text-[#222] hover:opacity-65 py-1.5 flex-1"
                      >
                        {cat.label}
                      </Link>
                      {cat.sublinks && cat.sublinks.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setExpandedCat(isExpanded ? '' : cat.label)}
                          aria-label={`Toggle ${cat.label}`}
                          className="p-1.5 text-neutral-500 hover:text-black cursor-pointer"
                        >
                          <ChevronRight
                            className={`w-4 h-4 transition-transform ${
                              isExpanded ? 'rotate-90' : ''
                            }`}
                          />
                        </button>
                      )}
                    </div>

                    {cat.sublinks && isExpanded && (
                      <div className="pl-3 pb-2 space-y-1.5">
                        {cat.sublinks.map((sub) => (
                          <Link
                            key={sub.label}
                            href={sub.href}
                            onClick={() => setMenuOpen(false)}
                            className="block text-[12px] text-neutral-600 hover:text-black py-1"
                          >
                            {sub.label}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

              {drawerTab === 'THE EDIT' && editSpotlights.length > 0 && (
                <div className="grid grid-cols-2 gap-3 pt-4">
                  {editSpotlights.map((card) => (
                    <Link
                      key={card.title}
                      href={card.href}
                      onClick={() => setMenuOpen(false)}
                      className="group block overflow-hidden border border-[#ececec]"
                    >
                      <div className="aspect-[4/5] bg-neutral-100 overflow-hidden">
                        <SafeImage
                          src={card.image}
                          alt={card.title}
                          className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                        />
                      </div>
                      <div className="p-2.5 bg-white">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-black line-clamp-1">
                          {card.title}
                        </p>
                        <p className="text-[10px] text-neutral-500 line-clamp-1 mt-0.5">
                          {card.subtitle}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-[#ececec] bg-[#fafafa] flex items-center justify-between gap-3">
              <Link
                href={isSignedIn ? (signedInRole === 'admin' ? '/admin/dashboard' : '/account') : '/auth/login'}
                onClick={() => setMenuOpen(false)}
                className="text-[11px] font-semibold uppercase tracking-[0.08em] text-black hover:underline cursor-pointer"
              >
                {isSignedIn
                  ? signedInRole === 'admin'
                    ? 'Admin Panel'
                    : 'My Account'
                  : 'Sign In / Register'}
              </Link>
              <Link
                href="/contact"
                onClick={() => setMenuOpen(false)}
                className="text-[11px] uppercase tracking-[0.08em] text-neutral-600 hover:text-black"
              >
                Need Help?
              </Link>
            </div>
          </aside>
        </div>
      )}

    </>
  );
}
