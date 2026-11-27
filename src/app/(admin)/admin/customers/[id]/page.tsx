'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, KeyRound } from 'lucide-react';
import toast from 'react-hot-toast';

export default function AdminCustomerDetailPage() {
  const params = useParams<{ id: string }>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [data, setData] = useState<any>(null);
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => {
    fetch(`/api/users/${params.id}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => setData(j.data || null));
  }, [params.id]);

  const resetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`/api/users/${params.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ newPassword }),
    });
    const j = await res.json();
    if (j.success) {
      toast.success('Client password updated in MongoDB!');
      setNewPassword('');
    } else {
      toast.error(j.error || 'Failed');
    }
  };

  if (!data) return <div className="p-8 text-neutral-500 text-sm">Loading customer...</div>;

  return (
    <div className="space-y-6 max-w-4xl">
      <Link
        href="/admin/customers"
        className="text-neutral-500 hover:text-black text-xs inline-flex items-center gap-1.5"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Customers
      </Link>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-[#e5e5e5] rounded-2xl p-6 text-sm text-[#444444] space-y-2.5 shadow-xs">
          <h2 className="text-black font-bold text-lg">{data.user.name}</h2>
          <p>
            <strong className="text-black">Email:</strong> {data.user.email}
          </p>
          <p>
            <strong className="text-black">Phone:</strong> {data.user.phone || '—'}
          </p>
          <p>
            <strong className="text-black">Orders Placed:</strong> {data.orders.length}
          </p>
          <p>
            <strong className="text-black">Returns:</strong> {data.returns.length}
          </p>
        </div>

        <form
          onSubmit={resetPassword}
          className="bg-white border border-[#e5e5e5] rounded-2xl p-6 space-y-3 text-sm shadow-xs"
        >
          <h3 className="text-black font-semibold flex items-center gap-2 uppercase text-xs tracking-wider">
            <KeyRound className="w-4 h-4" /> Client Panel Password Setting
          </h3>
          <p className="text-xs text-[#666666]">
            Set or reset this customer&apos;s login password in MongoDB.
          </p>
          <input
            type="password"
            minLength={6}
            required
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (min 6 chars)"
            className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
          />
          <button
            type="submit"
            className="bg-black hover:bg-neutral-800 text-white px-5 py-2.5 rounded-[10px] text-xs font-semibold uppercase tracking-wider cursor-pointer"
          >
            Update Customer Password
          </button>
        </form>
      </div>
    </div>
  );
}
