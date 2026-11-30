'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { signOut } from 'next-auth/react';
import AdminSidebar from '@/components/admin/AdminSidebar';
import AdminHeader from '@/components/admin/AdminHeader';
import { AdminDashboardSkeleton } from '@/components/ui/Skeletons';
import { getTabSession, clearTabSession } from '@/lib/tabAuth';

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const isLoginPage = pathname === '/admin/login';

  useEffect(() => {
    let mounted = true;
    async function checkAuth() {
      if (isLoginPage) return;

      const tabAuth = getTabSession();
      if (!tabAuth || tabAuth.role !== 'admin') {
        clearTabSession();
        await fetch('/api/admin/auth', { method: 'DELETE' }).catch(() => {});
        await signOut({ redirect: false }).catch(() => {});
        if (!mounted) return;
        setIsAuthenticated(false);
        router.replace('/admin/login');
        return;
      }

      try {
        const res = await fetch('/api/admin/auth?optional=1', { cache: 'no-store' });
        if (!mounted) return;
        const j = await res.json().catch(() => ({ authenticated: false }));
        if (res.ok && j.authenticated) {
          setIsAuthenticated(true);
        } else {
          clearTabSession();
          setIsAuthenticated(false);
          router.replace('/admin/login');
        }
      } catch {
        if (!mounted) return;
        setIsAuthenticated(false);
        router.replace('/admin/login');
      }
    }
    void checkAuth();
    return () => {
      mounted = false;
    };
  }, [pathname, isLoginPage, router]);

  if (isLoginPage) {
    return <>{children}</>;
  }

  if (isAuthenticated !== true) {
    return (
      <div className="min-h-screen bg-[#f9f9fb] p-6 md:p-8">
        <div className="max-w-6xl mx-auto">
          <AdminDashboardSkeleton />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f9f9fb] text-[#222222] flex">
      <AdminSidebar open={sidebarOpen} onToggle={() => setSidebarOpen(!sidebarOpen)} />
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ${
          sidebarOpen ? 'ml-64' : 'ml-16'
        }`}
      >
        <AdminHeader />
        <main className="flex-1 p-6 md:p-8 overflow-auto bg-[#f9f9fb]">{children}</main>
      </div>
    </div>
  );
}
