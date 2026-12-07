'use client';

import React, { useState } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Input from '@/components/ui/Input';
import SafeImage from '@/components/ui/SafeImage';
import Logo from '@/components/brand/Logo';
import { markTabSession, clearTabSession } from '@/lib/tabAuth';
import toast from 'react-hot-toast';

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirm: '' });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password !== form.confirm) {
      toast.error('Passwords do not match');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          phone: form.phone,
          password: form.password,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        toast.error(json.error || 'Registration failed');
        setLoading(false);
        return;
      }
      const signInRes = await signIn('credentials', {
        email: form.email.trim().toLowerCase(),
        password: form.password,
        redirect: false,
      });
      if (!signInRes || signInRes.error || signInRes.ok === false) {
        toast.success('Account created! Please sign in.');
        router.push('/auth/login');
        return;
      }
      clearTabSession();
      markTabSession('customer', form.email.trim().toLowerCase(), form.name.trim());
      toast.success('Account created!');
      window.location.replace('/account');
    } catch {
      toast.error('Failed to register');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-[1100px] mx-auto px-4 md:px-8 py-12">
      <div className="grid grid-cols-1 md:grid-cols-2 border border-[#e5e5e5] rounded-2xl overflow-hidden bg-white">
        <div className="p-8 md:p-12 space-y-5">
          <div>
            <div className="mb-2.5">
              <Logo tone="dark" size="sm" href={null} />
            </div>
            <h1 className="sapphire-section-heading text-2xl mt-1">Create Account</h1>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input label="Full Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            <Input label="Email Address *" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
            <Input label="Phone Number" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <Input label="Password *" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
            <Input label="Confirm Password *" type="password" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} required />
            <button type="submit" disabled={loading} className="sapphire-btn-primary w-full h-11">
              {loading ? 'Creating Account...' : 'Create Account'}
            </button>
          </form>

          <p className="text-xs text-[#555555]">
            Already have an account?{' '}
            <Link href="/auth/login" className="font-bold text-black underline">Sign In</Link>
          </p>
        </div>

        <div className="hidden md:block bg-gray-100">
          <SafeImage
            src="https://cdn.shopify.com/s/files/1/0027/2596/9964/files/into_the_evening_d.webp"
            fallbackSrc="https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=800&h=1000&fit=crop&q=80"
            alt="ShopAssist AI Online Store"
            className="w-full h-full object-cover object-top"
          />
        </div>
      </div>
    </div>
  );
}
