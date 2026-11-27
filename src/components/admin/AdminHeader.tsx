'use client';

import { usePathname, useRouter } from 'next/navigation';
import { signOut } from 'next-auth/react';
import { Menu, ExternalLink, LogOut, ShoppingBag } from 'lucide-react';
import { notifyStoreSync } from '@/lib/sync';
import { clearTabSession } from '@/lib/tabAuth';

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
  onToggleSidebar,
}: {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const title =
    Object.entries(PAGE_TITLES).find(([k]) => pathname === k || pathname.startsWith(k + '/'))?.[1] ||
    'Admin Panel';

  const handleLogout = async () => {
    clearTabSession();
    await fetch('/api/admin/auth', { method: 'DELETE' });
    await signOut({ redirect: false });
    notifyStoreSync('auth');
    router.push('/admin/login');
  };

  return (
    <header className="h-16 bg-white border-b border-[#e5e5e5] flex items-center justify-between px-6 sticky top-0 z-30 shrink-0">
      <div className="flex items-center gap-3">
        <button
          onClick={onToggleSidebar}
          aria-label="Toggle sidebar"
          className="text-neutral-600 hover:text-black p-1.5 rounded-lg hover:bg-neutral-100 cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>
        <h1 className="text-black font-semibold text-sm md:text-base uppercase tracking-[0.08em]">
          {title}
        </h1>
      </div>

      <div className="flex items-center gap-2.5">
        <a
          href="/products"
          target="_blank"
          rel="noopener noreferrer"
          className="hidden sm:inline-flex text-xs text-[#222222] hover:border-black px-3 py-1.5 rounded-[10px] border border-[#e5e5e5] items-center gap-1.5 transition-colors"
        >
          <ShoppingBag className="w-3.5 h-3.5" /> Catalog
        </a>
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-white bg-black hover:bg-neutral-800 px-3.5 py-1.5 rounded-[10px] flex items-center gap-1.5 font-medium transition-colors"
        >
          Live Storefront <ExternalLink className="w-3.5 h-3.5" />
        </a>
        <button
          onClick={handleLogout}
          className="text-xs text-red-600 hover:bg-red-50 px-3 py-1.5 rounded-[10px] border border-red-200 flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" /> Logout
        </button>
      </div>
    </header>
  );
}
