'use client';

import { usePathname } from 'next/navigation';
import { Menu, ShoppingBag } from 'lucide-react';

const PAGE_TITLES: Record<string, string> = {
  '/admin/dashboard': 'Store & AI Dashboard',
  '/admin/products': 'Products Catalog',
  '/admin/categories': 'Categories',
  '/admin/orders': 'Orders & Payments',
  '/admin/customers': 'Customers',
  '/admin/returns': 'Returns & Refunds',
  '/admin/tickets': 'Support Tickets',
  '/admin/ai-dashboard': 'AI Support Analytics',
  '/admin/settings': 'Settings & Store Content',
};

export default function AdminHeader({
  onOpenMobileMenu,
}: {
  onOpenMobileMenu?: () => void;
}) {
  const pathname = usePathname();

  const title =
    Object.entries(PAGE_TITLES).find(([k]) => pathname === k || pathname.startsWith(k + '/'))?.[1] ||
    'Admin Panel';

  return (
    <header className="h-16 bg-white border-b border-[#e5e5e5] flex items-center justify-between gap-3 px-4 sm:px-6 sticky top-0 z-20 shrink-0">
      <div className="flex items-center gap-2.5 min-w-0">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open admin menu"
            className="lg:hidden p-2 rounded-lg text-neutral-700 hover:text-black hover:bg-neutral-100 border border-[#e5e5e5] cursor-pointer shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}
        <h1 className="text-black font-semibold text-xs sm:text-sm md:text-base uppercase tracking-[0.08em] truncate">
          {title}
        </h1>
      </div>
      <a
        href="/products"
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex text-[11px] sm:text-xs text-[#222222] hover:border-black px-2.5 sm:px-3 py-1.5 rounded-[10px] border border-[#e5e5e5] items-center gap-1.5 transition-colors shrink-0"
      >
        <ShoppingBag className="w-3.5 h-3.5" />
        <span>Catalog</span>
      </a>
    </header>
  );
}
