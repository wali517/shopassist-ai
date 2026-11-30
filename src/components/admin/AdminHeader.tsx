'use client';

import { usePathname } from 'next/navigation';
import { ShoppingBag } from 'lucide-react';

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

export default function AdminHeader() {
  const pathname = usePathname();

  const title =
    Object.entries(PAGE_TITLES).find(([k]) => pathname === k || pathname.startsWith(k + '/'))?.[1] ||
    'Admin Panel';

  return (
    <header className="h-16 bg-white border-b border-[#e5e5e5] flex items-center justify-between px-6 sticky top-0 z-30 shrink-0">
      <h1 className="text-black font-semibold text-sm md:text-base uppercase tracking-[0.08em]">
        {title}
      </h1>
      <a
        href="/products"
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex text-xs text-[#222222] hover:border-black px-3 py-1.5 rounded-[10px] border border-[#e5e5e5] items-center gap-1.5 transition-colors"
      >
        <ShoppingBag className="w-3.5 h-3.5" /> Catalog
      </a>
    </header>
  );
}
