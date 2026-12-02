'use client';

import React, { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Loader2 } from 'lucide-react';
import Logo from '@/components/brand/Logo';
import toast from 'react-hot-toast';

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!token) {
      setError('Invalid or missing reset token. Please request a new reset email.');
      return;
    }
    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword }),
      });
      const j = await res.json();
      if (!res.ok || !j.success) {
        setError(j.error || 'Could not reset password.');
        toast.error(j.error || 'Could not reset password.');
        return;
      }
      setDone(true);
      toast.success('Password reset successfully!');
    } catch {
      setError('Request failed. Please try again.');
      toast.error('Request failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-[520px] mx-auto px-4 md:px-8 py-14">
      <div className="border border-[#e5e5e5] rounded-2xl bg-white p-8 md:p-10 space-y-6">
        <div>
          <div className="mb-2.5">
            <Logo tone="dark" size="sm" href={null} />
          </div>
          <h1 className="sapphire-section-heading text-2xl mt-1">Reset Password</h1>
          <p className="text-xs text-[#666666] mt-1">
            Enter a new password for your ShopAssist AI account.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        {done ? (
          <div className="p-5 rounded-xl bg-emerald-50 border border-emerald-200 space-y-4 text-xs text-emerald-900">
            <p className="font-bold flex items-center gap-2 text-sm">
              <CheckCircle2 size={17} /> Password Updated
            </p>
            <p>Your password has been reset successfully. You can now sign in with your new password.</p>
            <Link href="/auth/login" className="sapphire-btn-primary w-full h-11">
              Go to Sign In
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="w-full">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1.5">
                New Password (min 6 chars)
              </label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new password"
                  minLength={6}
                  required
                  className="w-full h-11 px-3.5 pr-11 text-sm bg-white border border-[#d4d4d4] focus:border-black rounded-[6px] outline-none transition-colors text-[#222222] placeholder-gray-400"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-black"
                >
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="w-full">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1.5">
                Confirm New Password
              </label>
              <input
                type={showPass ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm new password"
                minLength={6}
                required
                className="w-full h-11 px-3.5 text-sm bg-white border border-[#d4d4d4] focus:border-black rounded-[6px] outline-none transition-colors text-[#222222] placeholder-gray-400"
              />
            </div>

            <button type="submit" disabled={loading} className="sapphire-btn-primary w-full h-11 gap-2">
              {loading ? (
                <>
                  <Loader2 size={15} className="animate-spin" /> Resetting Password...
                </>
              ) : (
                'Reset Password'
              )}
            </button>
          </form>
        )}

        <Link
          href="/auth/login"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-black hover:underline underline-offset-4"
        >
          <ArrowLeft size={14} /> Back to Sign In
        </Link>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="max-w-[520px] mx-auto px-4 py-14 text-xs text-gray-500">Loading...</div>}>
      <ResetPasswordForm />
    </Suspense>
  );
}
