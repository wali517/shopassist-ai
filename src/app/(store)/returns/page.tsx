'use client';

import React, { useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { RotateCcw, CheckCircle2, Info } from 'lucide-react';
import { notifyStoreSync } from '@/lib/sync';
import Breadcrumb from '@/components/store/Breadcrumb';
import { SkeletonBox } from '@/components/ui/Skeletons';
import toast from 'react-hot-toast';

function ReturnsContent() {
  const searchParams = useSearchParams();
  const [orderNumber, setOrderNumber] = useState(searchParams.get('order') || 'SA-2026-1002');
  const [reason, setReason] = useState('wrong_size');
  const [description, setDescription] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [createdReturn, setCreatedReturn] = useState<{
    returnNumber: string;
    refundReference?: string;
    refundAmount: number;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/returns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderNumber, reason, description, customerEmail: email }),
      });
      const json = await res.json();
      if (!json.success) {
        toast.error(json.error || 'Order is not eligible for return');
      } else {
        setCreatedReturn(json.data);
        notifyStoreSync('returns');
        toast.success(`Return ${json.data.returnNumber} initiated!`);
      }
    } catch {
      toast.error('Failed to submit return request');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-[900px] mx-auto px-4 md:px-8 pb-20">
      <Breadcrumb items={[{ label: 'Returns & Exchanges' }]} />

      <div className="py-8">
        <h1 className="sapphire-section-heading text-2xl md:text-3xl mb-2">Returns & Refund Portal</h1>
        <p className="text-sm text-[#555555]">
          Submit a 30-day return request or ask our ShopAssist AI chatbot anytime.
        </p>
      </div>

      {createdReturn ? (
        <div className="border border-emerald-200 bg-emerald-50 rounded-2xl p-8 text-center space-y-3">
          <CheckCircle2 size={40} className="mx-auto text-emerald-700" />
          <h2 className="text-lg font-bold text-black">Return Request Created</h2>
          <p className="text-sm text-[#333333]">
            Return Reference: <strong>{createdReturn.returnNumber}</strong> · Mock Refund Workflow:{' '}
            <strong>{createdReturn.refundReference}</strong> (Rs. {createdReturn.refundAmount.toLocaleString()})
          </p>
          <p className="text-xs text-[#666666]">
            Your return request and refund workflow have been recorded in our order management system.
          </p>
          <div className="pt-3">
            <button onClick={() => setCreatedReturn(null)} className="sapphire-btn-primary">
              Submit Another Request
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
          <form onSubmit={handleSubmit} className="md:col-span-7 border border-[#e5e5e5] rounded-2xl p-6 space-y-4 bg-white">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1.5">Order Number *</label>
              <input
                type="text"
                required
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="Enter order number"
                className="w-full h-11 px-3.5 border border-gray-300 rounded-[6px] text-sm outline-none focus:border-black"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1.5">Email Address (Optional)</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your order email address"
                className="w-full h-11 px-3.5 border border-gray-300 rounded-[6px] text-sm outline-none focus:border-black"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1.5">Reason for Return *</label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full h-11 px-3.5 border border-gray-300 rounded-[6px] text-sm bg-white outline-none focus:border-black"
              >
                <option value="wrong_size">Size Fit Issue</option>
                <option value="defective">Defective / Damaged Item</option>
                <option value="not_as_described">Not as Described</option>
                <option value="wrong_item">Wrong Item Delivered</option>
                <option value="changed_mind">Changed Mind</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1.5">Additional Notes</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Share details so we can expedite your return..."
                className="w-full p-3.5 border border-gray-300 rounded-[6px] text-sm outline-none focus:border-black"
              />
            </div>

            <button type="submit" disabled={loading} className="sapphire-btn-primary w-full gap-2">
              <RotateCcw size={15} /> {loading ? 'Checking Eligibility...' : 'Submit Return Request'}
            </button>
          </form>

          <div className="md:col-span-5 bg-[#f6f6f8] border border-[#e5e5e5] rounded-2xl p-6 space-y-4 text-xs leading-relaxed text-[#444444]">
            <h2 className="text-xs font-bold uppercase tracking-wider text-black flex items-center gap-1.5">
              <Info size={14} /> Return Policy Summary
            </h2>
            <p>• Orders must be in <strong>Delivered</strong> status and within <strong>30 days</strong> of delivery.</p>
            <p>• Items must be unworn, unwashed, with original tags attached.</p>
            <p>• Fragrances and custom pieces are non-returnable unless damaged upon arrival.</p>
            <Link href="/policies/returns" className="inline-block font-semibold underline text-black">
              Read Full Return & Refund Policy
            </Link>
            <div className="pt-4 border-t border-neutral-200 space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-800">
                Instant AI Return &amp; Refund Agent
              </p>
              <div className="flex flex-wrap gap-2">
                {[
                  { label: 'Check Eligibility', prompt: 'Can I return this product?' },
                  { label: 'How Do I Get a Refund?', prompt: 'How do I get a refund?' },
                  { label: 'Start Refund in Chat', prompt: 'I want a refund for my order' },
                ].map((btn) => (
                  <button
                    key={btn.label}
                    type="button"
                    onClick={() =>
                      window.dispatchEvent(
                        new CustomEvent('shopassist:open-chat', { detail: { prompt: btn.prompt } })
                      )
                    }
                    className="text-xs px-3 py-1.5 bg-white border border-neutral-300 text-neutral-900 hover:bg-neutral-900 hover:text-white transition font-medium"
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ReturnsPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-[960px] mx-auto px-4 md:px-8 py-12 space-y-6">
          <SkeletonBox className="h-8 w-64 mx-auto" />
          <SkeletonBox className="h-72 w-full rounded-2xl" />
        </div>
      }
    >
      <ReturnsContent />
    </Suspense>
  );
}
