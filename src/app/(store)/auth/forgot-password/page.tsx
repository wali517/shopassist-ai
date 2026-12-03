'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Loader2, MailCheck } from 'lucide-react';
import Input from '@/components/ui/Input';
import SafeImage from '@/components/ui/SafeImage';
import Logo from '@/components/brand/Logo';
import toast from 'react-hot-toast';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        setError(json.error || 'Unable to send reset email.');
        toast.error(json.error || 'Unable to send reset email.');
        return;
      }

      setSent(true);
      toast.success('Reset link sent to your email!');
    } catch {
      setError('Something went wrong. Please try again.');
      toast.error('Failed to send reset email');
    } finally {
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
            <h1 className="sapphire-section-heading text-2xl mt-1">Forgot Password</h1>
            <p className="text-xs text-[#666666] mt-1">
              Enter your User or Admin email address and we&apos;ll send a reset link to your mailbox.
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          {sent ? (
            <div className="p-5 rounded-xl bg-emerald-50 border border-emerald-200 space-y-3">
              <div className="flex items-center gap-2 text-emerald-800 font-semibold text-sm">
                <MailCheck size={18} /> Check Your Mailbox
              </div>
              <p className="text-xs text-emerald-900 leading-relaxed">
                If an account exists for <strong>{email}</strong>, we&apos;ve sent a password reset link. Click the link in your email to set a new password.
              </p>
              <button
                type="button"
                onClick={() => setSent(false)}
                className="text-xs font-semibold underline text-emerald-900 cursor-pointer"
              >
                Send to another email
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                label="Account Email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email address"
                required
              />

              <button type="submit" disabled={loading} className="sapphire-btn-primary w-full h-11 gap-2">
                {loading ? (
                  <>
                    <Loader2 size={15} className="animate-spin" /> Sending Reset Link...
                  </>
                ) : (
                  'Send Reset Link'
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
