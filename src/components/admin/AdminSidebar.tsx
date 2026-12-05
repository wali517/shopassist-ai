'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { signOut } from 'next-auth/react';
import {
  LayoutDashboard,
  Package,
  Tags,
  ShoppingCart,
  Users,
  RotateCcw,
  MessageSquare,
  Bot,
  Settings,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  LogOut,
  ExternalLink,
  X,
  Store,
  LayoutTemplate,
  CreditCard,
  Mail,
  Lock,
} from 'lucide-react';
import { notifyStoreSync } from '@/lib/sync';
import { clearTabSession } from '@/lib/tabAuth';
import { LogoMark } from '@/components/brand/Logo';

const NAV_ITEMS = [
  { label: 'Dashboard', href: '/admin/dashboard', icon: LayoutDashboard },
  { label: 'Products', href: '/admin/products', icon: Package },
  { label: 'Categories', href: '/admin/categories', icon: Tags },
  { label: 'Orders & Payments', href: '/admin/orders', icon: ShoppingCart },
  { label: 'Customers', href: '/admin/customers', icon: Users },
  { label: 'Returns & Refunds', href: '/admin/returns', icon: RotateCcw },
  { label: 'Support Tickets', href: '/admin/tickets', icon: MessageSquare },
  { label: 'AI Analytics', href: '/admin/ai-dashboard', icon: Bot },
  { label: 'Settings & Store CMS', href: '/admin/settings', icon: Settings },
];

const SETTINGS_CHILDREN = [
  { id: 'general', label: 'Store & Shipping', icon: Store },
  { id: 'cms', label: 'Storefront CMS', icon: LayoutTemplate },
  { id: 'payments', label: 'Stripe & Payments', icon: CreditCard },
  { id: 'email', label: 'SMTP Email Config', icon: Mail },
  { id: 'ai', label: 'AI Assistant', icon: Bot },
  { id: 'security', label: 'Admin Password', icon: Lock },
  { id: 'emaillogs', label: 'Email Logs', icon: Mail },
];

export default function AdminSidebar({
  open,
  mobileOpen = false,
  onToggle,
  onCloseMobile,
}: {
  open: boolean;
  mobileOpen?: boolean;
  onToggle: () => void;
  onCloseMobile?: () => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const expanded = open || mobileOpen;
  const isSettingsRoute = pathname === '/admin/settings' || pathname.startsWith('/admin/settings/');
  const activeSettingsTab = searchParams.get('tab') || 'general';
  const [mobileSettingsOpen, setMobileSettingsOpen] = useState(isSettingsRoute);

  const handleLogout = async () => {
    clearTabSession();
    await fetch('/api/admin/auth', { method: 'DELETE' });
    await signOut({ redirect: false });
    notifyStoreSync('auth');
    onCloseMobile?.();
    router.push('/admin/login');
  };

  return (
    <aside
      className={`fixed left-0 top-0 h-full bg-white border-r border-[#e5e5e5] flex flex-col z-40 transition-all duration-300 ${
        mobileOpen ? 'translate-x-0 w-72 max-w-[85vw]' : '-translate-x-full lg:translate-x-0'
      } ${open ? 'lg:w-64' : 'lg:w-16'}`}
    >
      <div className="h-16 flex items-center justify-between px-3.5 border-b border-[#efefef] shrink-0">
        {expanded ? (
          <Link
            href="/admin/dashboard"
            onClick={() => onCloseMobile?.()}
            className="flex items-center gap-2.5 min-w-0"
          >
            <LogoMark size={28} tone="dark" />
            <div className="min-w-0">
              <div className="flex items-center gap-1 leading-none">
                <span className="text-black font-semibold text-[12px] tracking-[0.14em] uppercase truncate">
                  SHOPASSIST
                </span>
                <span className="text-[8px] font-bold tracking-[0.14em] px-1 py-[2px] rounded-[3px] bg-black text-white shrink-0">
                  AI
                </span>
              </div>
              <div className="text-[#666666] text-[9px] uppercase tracking-[0.12em] truncate mt-1">
                Admin Workspace
              </div>
            </div>
          </Link>
        ) : (
          <Link href="/admin/dashboard" aria-label="ShopAssist AI Admin" className="mx-auto flex items-center justify-center">
            <LogoMark size={30} tone="dark" />
          </Link>
        )}
        {open && (
          <button
            onClick={onToggle}
            aria-label="Collapse sidebar"
            className="hidden lg:inline-flex text-neutral-500 hover:text-black p-1 rounded-lg hover:bg-neutral-100 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        )}
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close sidebar"
            className="lg:hidden text-neutral-500 hover:text-black p-1.5 rounded-lg hover:bg-neutral-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {!open && (
        <button
          onClick={onToggle}
          aria-label="Expand sidebar"
          className="hidden lg:inline-flex absolute -right-3 top-20 bg-white border border-[#e5e5e5] rounded-full p-1 text-neutral-600 hover:text-black shadow-sm cursor-pointer"
        >
          <ChevronRight className="w-3 h-3" />
        </button>
      )}

      <nav className="flex-1 py-4 px-2.5 overflow-y-auto space-y-1">
        {NAV_ITEMS.map(({ label, href, icon: Icon }) => {
          const isActive = pathname === href || pathname.startsWith(href + '/');
          if (href === '/admin/settings') {
            return (
              <div key={href}>
                {/* Desktop: standard single Settings link */}
                <Link
                  href={href}
                  onClick={() => onCloseMobile?.()}
                  title={!expanded ? label : undefined}
                  className={`hidden lg:flex items-center gap-3 px-3 py-2.5 rounded-[10px] transition-colors ${
                    isActive
                      ? 'bg-black text-white shadow-xs'
                      : 'text-[#555555] hover:bg-[#f4f4f6] hover:text-black'
                  } ${!expanded ? 'justify-center' : ''}`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {expanded && <span className="text-xs font-medium tracking-wide truncate">{label}</span>}
                </Link>

                {/* Mobile/Tablet: Settings parent with child tabs */}
                <div className="lg:hidden space-y-1">
                  <button
                    type="button"
                    onClick={() => setMobileSettingsOpen((prev) => !prev)}
                    className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-[10px] transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-black text-white shadow-xs'
                        : 'text-[#555555] hover:bg-[#f4f4f6] hover:text-black'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="text-xs font-medium tracking-wide truncate">{label}</span>
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                        mobileSettingsOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {mobileSettingsOpen && (
                    <div className="pl-4 ml-3 border-l border-[#e5e5e5] space-y-1 py-0.5">
                      {SETTINGS_CHILDREN.map((child) => {
                        const ChildIcon = child.icon;
                        const childActive = isSettingsRoute && activeSettingsTab === child.id;
                        return (
                          <Link
                            key={child.id}
                            href={`/admin/settings?tab=${child.id}`}
                            onClick={() => onCloseMobile?.()}
                            className={`flex items-center gap-2.5 px-3 py-2 rounded-[8px] text-xs transition-colors ${
                              childActive
                                ? 'bg-[#f4f4f6] text-black font-semibold'
                                : 'text-[#666666] hover:bg-[#f4f4f6] hover:text-black font-medium'
                            }`}
                          >
                            <ChildIcon className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{child.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          }

          return (
            <Link
              key={href}
              href={href}
              onClick={() => onCloseMobile?.()}
              title={!expanded ? label : undefined}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-[10px] transition-colors ${
                isActive
                  ? 'bg-black text-white shadow-xs'
                  : 'text-[#555555] hover:bg-[#f4f4f6] hover:text-black'
              } ${!expanded ? 'justify-center' : ''}`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {expanded && <span className="text-xs font-medium tracking-wide truncate">{label}</span>}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-[#efefef] p-3 space-y-2 shrink-0 bg-[#fafafa]">
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          title={!expanded ? 'Open Storefront' : undefined}
          className={`flex items-center px-3 py-2 rounded-[10px] bg-black text-white hover:bg-neutral-800 text-xs font-medium transition-colors ${
            expanded ? 'justify-between' : 'justify-center'
          }`}
        >
          {expanded ? (
            <>
              <span>Open Storefront</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </>
          ) : (
            <ExternalLink className="w-4 h-4" />
          )}
        </a>
        <button
          onClick={handleLogout}
          title={!expanded ? 'Sign Out' : undefined}
          className={`w-full flex items-center gap-2 px-3 py-2 rounded-[10px] text-xs font-medium text-red-600 hover:bg-red-50 transition-colors cursor-pointer ${
            !expanded ? 'justify-center' : ''
          }`}
        >
          <LogOut className="w-4 h-4" />
          {expanded && <span>Sign Out</span>}
        </button>
      </div>
    </aside>
  );
}
