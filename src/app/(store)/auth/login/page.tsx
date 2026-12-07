'use client';

import React, { useState } from 'react';
import { signIn } from 'next-auth/react';
import Link from 'next/link';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import Input from '@/components/ui/Input';
import SafeImage from '@/components/ui/SafeImage';
import Logo from '@/components/brand/Logo';
import { markTabSession, clearTabSession } from '@/lib/tabAuth';
import toast from 'react-hot-toast';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const authRes = await fetch('/api/auth/unified', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const authJson = await authRes.json();

      if (!authRes.ok || !authJson.success) {
        setError(authJson.error || 'Invalid email or password');
        toast.error(authJson.error || 'Invalid email or password');
        setLoading(false);
        return;
      }

      const resolvedRole = authJson.role === 'admin' ? 'admin' : 'customer';
      if (resolvedRole !== 'admin') {
        const signInRes = await signIn('credentials', {
          email: email.trim().toLowerCase(),
          password,
          redirect: false,
        });
        if (!signInRes || signInRes.error || signInRes.ok === false) {
          const msg = 'Unable to start customer session. Please try again.';
          setError(msg);
          toast.error(msg);
          setLoading(false);
          return;
        }
      }

      clearTabSession();
      markTabSession(resolvedRole, authJson.user?.email || email, authJson.user?.name);
      toast.success(
        resolvedRole === 'admin'
          ? 'Signed in as Administrator'
          : `Welcome back, ${authJson.user?.name || 'Customer'}`
      );

      const targetUrl =
        authJson.redirectTo || (resolvedRole === 'admin' ? '/admin/dashboard' : '/account');
      window.location.replace(targetUrl);
    } catch {
      setError('Authentication failed. Please try again.');
      toast.error('Authentication failed');
      setLoading(false);
    }
  };

  return (
    <div className="max-w-[1100px] mx-auto px-4 md:px-8 py-12">
      <div className="grid grid-cols-1 md:grid-cols-2 border border-[#e5e5e5] rounded-2xl overflow-hidden bg-white">
        <div className="p-8 md:p-12 flex flex-col justify-center space-y-6">
          <div>
            <div className="mb-2.5">
              <Logo tone="dark" size="sm" href={null} />
            </div>
            <h1 className="sapphire-section-heading text-2xl mt-1">Account Sign In</h1>
            <p className="text-xs text-[#666666] mt-1">
              Sign in with your account email and password to access your dashboard.
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email address"
              required
            />

            <div className="w-full">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                  className="w-full h-11 px-3.5 pr-11 text-sm bg-white border border-[#d4d4d4] focus:border-black rounded-[6px] outline-none transition-colors text-[#222222] placeholder-gray-400"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-black"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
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

            <button type="submit" disabled={loading} className="sapphire-btn-primary w-full h-11 gap-2">
              {loading ? (
                <>
                  <Loader2 size={15} className="animate-spin" /> Signing In...
                </>
              ) : (
                'Sign In'
              )}
            </button>
          </form>

          <p className="text-xs text-[#555555]">
            New to ShopAssist AI?{' '}
            <Link href="/auth/register" className="font-bold text-black underline underline-offset-4">
              Create Account
            </Link>
          </p>
        </div>

        <div className="hidden md:block relative bg-gray-100">
          <SafeImage
            src="https://cdn.shopify.com/s/files/1/0027/2596/9964/files/sanam_saeed_d.webp?v=1795425859"
            fallbackSrc="https://images.unsplash.com/photo-1583391733956-6c78276477e2?w=800&h=1000&fit=crop&q=80"
            alt="ShopAssist AI Fashion"
            className="w-full h-full object-cover object-top"
          />
        </div>
      </div>
    </div>
  );
}
