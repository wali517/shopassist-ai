'use client';

import React, { useEffect, useState } from 'react';
import { useSession, signOut } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { User, Package, MapPin, RotateCcw, Lock, LogOut, Plus, Trash2 } from 'lucide-react';
import Breadcrumb from '@/components/store/Breadcrumb';
import OrderCard from '@/components/store/OrderCard';
import Input from '@/components/ui/Input';
import { AdminDetailSkeleton } from '@/components/ui/Skeletons';
import { getTabSession, markTabSession, clearTabSession } from '@/lib/tabAuth';
import toast from 'react-hot-toast';

interface Address {
  _id?: string;
  label: string;
  street: string;
  city: string;
  province: string;
  postalCode: string;
  isDefault?: boolean;
}

export default function AccountPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [tab, setTab] = useState<'orders' | 'profile' | 'addresses' | 'returns' | 'security'>('orders');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [addresses, setAddresses] = useState<Address[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [orders, setOrders] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [returns, setReturns] = useState<any[]>([]);
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [newAddr, setNewAddr] = useState<Address>({ label: 'Home', street: '', city: 'New York', province: 'NY', postalCode: '10001' });

  useEffect(() => {
    const currentTab = getTabSession();
    if (status === 'unauthenticated') {
      clearTabSession();
      router.replace('/auth/login');
      return;
    }
    if (status === 'authenticated') {
      const sessionRole = (session?.user as { role?: string } | undefined)?.role;
      if (sessionRole === 'admin' || currentTab?.role === 'admin') {
        router.replace('/admin/dashboard');
        return;
      }
      if (!currentTab && session?.user?.email) {
        markTabSession('customer', session.user.email, session.user.name || undefined);
      }
    }
  }, [status, session, router]);

  useEffect(() => {
    if (status !== 'authenticated') return;
    Promise.all([
      fetch('/api/account/profile').then((r) => r.json()),
      fetch('/api/orders?limit=20').then((r) => r.json()),
      fetch('/api/returns').then((r) => r.json()),
    ])
      .then(([prof, ord, ret]) => {
        if (prof.data) {
          setName(prof.data.name || '');
          setEmail(prof.data.email || '');
          setPhone(prof.data.phone || '');
          setAddresses(prof.data.addresses || []);
        }
        setOrders(ord.data || []);
        setReturns(ret.data || []);
      })
      .catch(() => {});
  }, [status]);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/account/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, phone }),
    });
    const j = await res.json();
    if (j.success) {
      if (j.data) {
        setName(j.data.name || name);
        setEmail(j.data.email || email);
        markTabSession('customer', j.data.email || email, j.data.name || name);
      }
      toast.success('Profile updated');
    } else toast.error(j.error || 'Failed');
  };

  const addAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    const updated = [...addresses, newAddr];
    const res = await fetch('/api/account/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ addresses: updated }),
    });
    const j = await res.json();
    if (j.success) {
      setAddresses(j.data.addresses || updated);
      setNewAddr({ label: 'Home', street: '', city: 'New York', province: 'NY', postalCode: '10001' });
      toast.success('Address added');
    }
  };

  const removeAddress = async (idx: number) => {
    const updated = addresses.filter((_, i) => i !== idx);
    const res = await fetch('/api/account/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ addresses: updated }),
    });
    if ((await res.json()).success) {
      setAddresses(updated);
      toast.success('Address removed');
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwords.newPassword !== passwords.confirm) {
      toast.error('Passwords do not match');
      return;
    }
    const res = await fetch('/api/account/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      }),
    });
    const j = await res.json();
    if (j.success) {
      toast.success('Password updated!');
      setPasswords({ currentPassword: '', newPassword: '', confirm: '' });
    } else {
      toast.error(j.error || 'Failed to update password');
    }
  };

  if (status === 'loading' || !session) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 md:px-8 py-12">
        <AdminDetailSkeleton />
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto px-4 md:px-8 pb-20">
      <Breadcrumb items={[{ label: 'My Account' }]} />

      <div className="py-6 flex flex-wrap items-center justify-between gap-4 border-b border-[#e5e5e5] mb-8">
        <div>
          <h1 className="sapphire-section-heading text-2xl">Welcome, {name || session.user.name}</h1>
          <p className="text-xs text-[#666666] mt-0.5">{email || session.user.email}</p>
        </div>
        <button
          onClick={() => {
            clearTabSession();
            void signOut({ callbackUrl: '/' });
          }}
          className="px-4 py-2 rounded-[8px] border border-gray-300 text-xs font-semibold uppercase flex items-center gap-1.5 hover:border-black cursor-pointer"
        >
          <LogOut size={14} /> Sign Out
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <aside className="lg:col-span-3 space-y-1.5">
          {[
            { id: 'orders', label: 'My Orders', icon: Package },
            { id: 'returns', label: 'Returns & Refunds', icon: RotateCcw },
            { id: 'profile', label: 'Profile Settings', icon: User },
            { id: 'addresses', label: 'Saved Addresses', icon: MapPin },
            { id: 'security', label: 'Password & Security', icon: Lock },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id as typeof tab)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-[10px] text-xs font-semibold uppercase tracking-wider transition-colors ${
                tab === item.id ? 'bg-black text-white' : 'bg-[#f6f6f8] text-[#333333] hover:bg-gray-200'
              }`}
            >
              <item.icon size={15} /> {item.label}
            </button>
          ))}
        </aside>

        <div className="lg:col-span-9">
          {tab === 'orders' && (
            <div className="space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-wider mb-2">Order History ({orders.length})</h2>
              {orders.length === 0 ? (
                <div className="p-10 text-center border rounded-xl">
                  <p className="text-sm text-gray-500 mb-4">You haven&apos;t placed any orders yet.</p>
                  <Link href="/products" className="sapphire-btn-primary">Shop Now</Link>
                </div>
              ) : (
                orders.map((ord) => <OrderCard key={ord._id} order={ord} />)
              )}
            </div>
          )}

          {tab === 'returns' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold uppercase tracking-wider">Return Requests ({returns.length})</h2>
                <Link href="/returns" className="text-xs font-semibold underline">+ New Return</Link>
              </div>
              {returns.length === 0 ? (
                <p className="text-sm text-gray-500">No return requests submitted.</p>
              ) : (
                returns.map((r) => (
                  <div key={r._id} className="border border-[#e5e5e5] rounded-xl p-5 bg-white flex flex-wrap justify-between gap-4">
                    <div>
                      <p className="text-sm font-bold text-black">{r.returnNumber}</p>
                      <p className="text-xs text-gray-500">Order {r.orderNumber} · Reason: {r.reason}</p>
                    </div>
                    <div className="text-right">
                      <span className="px-2.5 py-1 rounded-full bg-gray-100 text-xs font-bold uppercase">{r.status}</span>
                      <p className="text-sm font-bold text-black mt-1">${r.refundAmount.toLocaleString()}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'profile' && (
            <form onSubmit={saveProfile} className="border border-[#e5e5e5] rounded-xl p-6 bg-white space-y-4 max-w-lg">
              <h2 className="text-sm font-bold uppercase tracking-wider">Profile Information</h2>
              <Input label="Full Name" value={name} onChange={(e) => setName(e.target.value)} required />
              <Input label="Email Address" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              <Input label="Phone Number" value={phone} onChange={(e) => setPhone(e.target.value)} />
              <button type="submit" className="sapphire-btn-primary">Save Changes</button>
            </form>
          )}

          {tab === 'addresses' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {addresses.map((a, idx) => (
                  <div key={idx} className="border border-[#e5e5e5] rounded-xl p-4 bg-white flex justify-between items-start">
                    <div className="text-xs space-y-1">
                      <p className="font-bold uppercase text-black">{a.label}</p>
                      <p className="text-gray-600">{a.street}</p>
                      <p className="text-gray-600">{a.city}, {a.province} {a.postalCode}</p>
                    </div>
                    <button onClick={() => removeAddress(idx)} className="text-gray-400 hover:text-red-600">
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
              <form onSubmit={addAddress} className="border border-[#e5e5e5] rounded-xl p-6 bg-[#f6f6f8] space-y-4 max-w-lg">
                <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                  <Plus size={14} /> Add New Address
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Label" value={newAddr.label} onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })} required />
                  <Input label="Postal Code" value={newAddr.postalCode} onChange={(e) => setNewAddr({ ...newAddr, postalCode: e.target.value })} />
                </div>
                <Input label="Street Address" value={newAddr.street} onChange={(e) => setNewAddr({ ...newAddr, street: e.target.value })} required />
                <div className="grid grid-cols-2 gap-3">
                  <Input label="City" value={newAddr.city} onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })} required />
                  <Input label="Province" value={newAddr.province} onChange={(e) => setNewAddr({ ...newAddr, province: e.target.value })} required />
                </div>
                <button type="submit" className="sapphire-btn-primary">Save Address</button>
              </form>
            </div>
          )}

          {tab === 'security' && (
            <form onSubmit={changePassword} className="border border-[#e5e5e5] rounded-xl p-6 bg-white space-y-4 max-w-lg">
              <h2 className="text-sm font-bold uppercase tracking-wider">Change Client Password</h2>
              <Input
                label="Current Password"
                type="password"
                value={passwords.currentPassword}
                onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
                required
              />
              <Input
                label="New Password (min 6 chars)"
                type="password"
                value={passwords.newPassword}
                onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
                required
              />
              <Input
                label="Confirm New Password"
                type="password"
                value={passwords.confirm}
                onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })}
                required
              />
              <button type="submit" className="sapphire-btn-primary">Update Password</button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
