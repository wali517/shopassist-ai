'use client';

import { useState } from 'react';
import Link from 'next/link';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Loader2, ShieldCheck, ArrowUpRight } from 'lucide-react';
import { notifyStoreSync } from '@/lib/sync';
import { markTabSession, clearTabSession } from '@/lib/tabAuth';
import Logo from '@/components/brand/Logo';
import toast from 'react-hot-toast';

export default function AdminLoginPage() {
  const router = useRouter();
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/auth/unified', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        setError(json.error || 'Invalid email or password.');
        setLoading(false);
        return;
      }

      await signIn('credentials', {
        email: form.email,
        password: form.password,
        redirect: false,
      });

      const resolvedRole = json.role === 'admin' ? 'admin' : 'customer';
      clearTabSession();
      markTabSession(resolvedRole, json.user?.email || form.email, json.user?.name);
      toast.success(
        resolvedRole === 'admin' ? 'Signed in to Admin Dashboard' : 'Signed in to Client Account'
      );

      notifyStoreSync('auth');
      router.push(json.redirectTo || (resolvedRole === 'admin' ? '/admin/dashboard' : '/account'));
    } catch {
      setError('Authentication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f9f9fb] text-[#222222] flex">
      <div className="hidden lg:flex lg:w-1/2 bg-white flex-col justify-between p-12 border-r border-[#e5e5e5]">
        <div className="flex items-center gap-3">
          <Logo tone="dark" size="sm" href="/" />
          <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#666666] border-l border-[#e5e5e5] pl-3">
            PORTAL
          </span>
        </div>

        <div className="max-w-md">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#666666] mb-3">
            UNIFIED ACCOUNT GATEWAY
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-black leading-tight mb-4">
            Store Management &amp; Customer Portal
          </h1>
          <p className="text-[#555555] text-sm leading-relaxed">
            Sign in with your account email and password. Sessions bind securely to this browser tab and automatically close when the tab closes.
          </p>
        </div>

        <div className="flex items-center justify-between text-[#666666] text-xs pt-6 border-t border-[#efefef]">
          <span className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" /> Authenticated Admin Session
          </span>
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-black font-medium hover:underline flex items-center gap-1"
          >
            Open Storefront <ArrowUpRight className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 bg-white lg:bg-[#f9f9fb]">
        <div className="w-full max-w-md bg-white border border-[#e5e5e5] rounded-2xl p-8 shadow-sm">
          <div className="lg:hidden mb-5">
            <Logo tone="dark" size="sm" href="/" />
          </div>
          <div className="mb-7">
            <h2 className="text-xl font-semibold uppercase tracking-[0.08em] text-black mb-1.5">
              Sign In
            </h2>
            <p className="text-[#666666] text-xs">
              Enter your email and password to continue.
            </p>
          </div>

          {error && (
            <div className="mb-5 bg-red-50 border border-red-200 rounded-xl p-3.5 text-red-700 text-xs">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-[#444444] mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="Enter your email address"
                className="w-full h-11 bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 text-[#222222] text-sm outline-none focus:border-black transition-colors"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-[#444444] mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Enter your password"
                  className="w-full h-11 bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 pr-11 text-[#222222] text-sm outline-none focus:border-black transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-black cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex justify-end">
              <Link
                href="/auth/forgot-password"
                className="text-xs text-[#555555] hover:text-black underline underline-offset-4"
              >
                Forgot Password?
              </Link>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 bg-black hover:bg-neutral-800 disabled:opacity-50 text-white text-xs font-semibold uppercase tracking-[0.14em] rounded-[10px] transition flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Signing In...
                </>
              ) : (
                'Sign In'
              )}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-[#efefef] text-center">
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-[#666666] hover:text-black underline inline-flex items-center gap-1"
            >
              Open Storefront in New Tab <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
