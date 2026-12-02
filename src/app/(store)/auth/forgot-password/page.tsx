'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Loader2, MailCheck } from 'lucide-react';
import Input from '@/components/ui/Input';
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
        body: JSON.stringify({ email: email.trim() }),
      });
      const j = await res.json();
      if (!res.ok || !j.success) {
        setError(j.error || 'Could not send reset email.');
        toast.error(j.error || 'Could not send reset email.');
        return;
      }
      setSent(true);
      toast.success('Check your mailbox for the reset link.');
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
          <h1 className="sapphire-section-heading text-2xl mt-1">Forgot Password</h1>
          <p className="text-xs text-[#666666] mt-1">
            Enter your user or admin email address and we&apos;ll send a password reset link to your mailbox.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        {sent ? (
          <div className="p-5 rounded-xl bg-emerald-50 border border-emerald-200 space-y-3 text-xs text-emerald-900">
            <p className="font-bold flex items-center gap-2 text-sm">
              <MailCheck size={17} /> Reset Email Sent
            </p>
            <p>
              If an account exists for <strong>{email}</strong>, a password reset link has been sent to your mailbox. The link expires in 30 minutes.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Email Address"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your account email"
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
    </div>
  );
}
