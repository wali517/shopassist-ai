'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Search, Package, Truck, MapPin, XCircle, RotateCcw } from 'lucide-react';
import { notifyStoreSync, subscribeStoreSync } from '@/lib/sync';
import Breadcrumb from '@/components/store/Breadcrumb';
import ConfirmModal from '@/components/ui/ConfirmModal';
import { SkeletonBox } from '@/components/ui/Skeletons';
import toast from 'react-hot-toast';

interface TrackedOrder {
  _id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  refundReference?: string;
  refundAmount?: number;
  trackingNumber?: string;
  trackingCarrier?: string;
  estimatedDelivery?: string;
  deliveredAt?: string;
  total: number;
  createdAt: string;
  shippingAddress: { name: string; email?: string; phone: string; street: string; city: string; province: string };
  items: { name: string; image?: string; quantity: number; price: number; size?: string }[];
  statusHistory: { status: string; timestamp: string; note?: string }[];
}

const STEPS = ['pending', 'confirmed', 'processing', 'shipped', 'delivered'];

function TrackOrderContent() {
  const searchParams = useSearchParams();
  const [orderInput, setOrderInput] = useState(searchParams.get('order') || '');
  const [emailInput, setEmailInput] = useState(searchParams.get('email') || '');
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [loading, setLoading] = useState(false);
  const [editingAddress, setEditingAddress] = useState(false);
  const [newStreet, setNewStreet] = useState('');
  const [newCity, setNewCity] = useState('');
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const buildTrackQuery = (num: string, emailVal?: string) => {
    const qs = new URLSearchParams({ order: num.trim() });
    if (emailVal?.trim()) qs.set('email', emailVal.trim());
    return `/api/orders/track?${qs.toString()}`;
  };

  const lookup = async (num: string, emailVal = emailInput) => {
    if (!num.trim()) return;
    setLoading(true);
    try {
      const res = await fetch(buildTrackQuery(num, emailVal));
      const json = await res.json();
      if (json.success) {
        setOrder(json.data);
        setNewStreet(json.data.shippingAddress.street);
        setNewCity(json.data.shippingAddress.city);
      } else {
        setOrder(null);
        toast.error(json.error || 'Order not found');
      }
    } catch {
      toast.error('Failed to look up order');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const initial = searchParams.get('order');
    const initialEmail = searchParams.get('email') || '';
    if (initial) {
      fetch(buildTrackQuery(initial, initialEmail), { cache: 'no-store' })
        .then((r) => r.json())
        .then((json) => {
          if (json.success) {
            setOrder(json.data);
            setNewStreet(json.data.shippingAddress.street);
            setNewCity(json.data.shippingAddress.city);
          }
        })
        .catch(() => {});
    }
  }, [searchParams]);

  const activeTrackedNumber = order?.orderNumber;
  useEffect(() => {
    if (!activeTrackedNumber) return;
    return subscribeStoreSync((topic) => {
      if (topic === 'all' || topic === 'orders' || topic === 'returns') {
        fetch(buildTrackQuery(activeTrackedNumber, emailInput), { cache: 'no-store' })
          .then((r) => r.json())
          .then((json) => {
            if (json.success) setOrder(json.data);
          })
          .catch(() => {});
      }
    });
  }, [activeTrackedNumber, emailInput]);

  const handleUpdateAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;
    const res = await fetch('/api/orders/track', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderNumber: order.orderNumber,
        email: emailInput.trim() || undefined,
        action: 'update_address',
        shippingAddress: { street: newStreet, city: newCity },
      }),
    });
    const json = await res.json();
    if (json.success) {
      setOrder(json.data);
      setEditingAddress(false);
      notifyStoreSync('orders');
      notifyStoreSync('ai');
      toast.success('Delivery address updated!');
    } else {
      toast.error(json.error || 'Cannot update address');
    }
  };

  const handleCancelOrder = async () => {
    if (!order) return;
    setCancelling(true);
    try {
      const res = await fetch('/api/orders/track', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderNumber: order.orderNumber,
          email: emailInput.trim() || undefined,
          action: 'cancel',
        }),
      });
      const json = await res.json();
      if (json.success) {
        setOrder(json.data);
        setCancelModalOpen(false);
        notifyStoreSync('orders');
        notifyStoreSync('returns');
        notifyStoreSync('ai');
        toast.success(
          json.refunded
            ? 'Order cancelled & refund processed!'
            : 'Order cancelled and cancellation email dispatched!'
        );
      } else {
        toast.error(json.error || 'Unable to cancel order');
      }
    } finally {
      setCancelling(false);
    }
  };

  const activeStepIdx = order ? STEPS.indexOf(order.status) : -1;

  return (
    <div className="max-w-[1000px] mx-auto px-4 md:px-8 pb-20">
      <ConfirmModal
        open={cancelModalOpen}
        title="Cancel Order?"
        message={
          order?.paymentMethod === 'stripe' && order?.paymentStatus === 'paid'
            ? `Cancel order ${order.orderNumber}? Your payment of $${order.total.toLocaleString()} will be refunded.`
            : `Are you sure you want to cancel order ${order?.orderNumber || ''}?`
        }
        confirmLabel="Cancel Order"
        variant="danger"
        loading={cancelling}
        onCancel={() => setCancelModalOpen(false)}
        onConfirm={() => void handleCancelOrder()}
      />
      <Breadcrumb items={[{ label: 'Track Order' }]} />

      <div className="py-8 text-center">
        <h1 className="sapphire-section-heading text-2xl md:text-3xl mb-2">Track Your Order</h1>
        <p className="text-xs md:text-sm text-[#666666]">
          Enter your order number to view live courier tracking, delivery schedule, or update pre-dispatch details.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            lookup(orderInput, emailInput);
          }}
          className="mt-6 max-w-2xl mx-auto flex flex-col sm:flex-row gap-2"
        >
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={orderInput}
              onChange={(e) => setOrderInput(e.target.value)}
              placeholder="Order number (e.g. SA-2026-1001)"
              className="w-full h-11 pl-10 pr-4 border border-gray-300 rounded-[10px] text-sm outline-none focus:border-black"
            />
          </div>
          <input
            type="email"
            value={emailInput}
            onChange={(e) => setEmailInput(e.target.value)}
            placeholder="Checkout email (required if signed out)"
            className="sm:w-64 h-11 px-3.5 border border-gray-300 rounded-[10px] text-sm outline-none focus:border-black"
          />
          <button type="submit" disabled={loading} className="sapphire-btn-primary h-11">
            {loading ? 'Checking...' : 'Track'}
          </button>
        </form>
      </div>

      {loading && !order && (
        <div className="border border-[#e5e5e5] rounded-2xl p-6 md:p-8 bg-white space-y-6">
          <div className="flex justify-between gap-4 pb-4 border-b border-gray-100">
            <div className="space-y-2">
              <SkeletonBox className="h-6 w-36" />
              <SkeletonBox className="h-4 w-72" />
            </div>
            <SkeletonBox className="h-7 w-24 rounded-full" />
          </div>
          <SkeletonBox className="h-12 w-full rounded-xl" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <SkeletonBox className="h-40 w-full rounded-xl" />
            <SkeletonBox className="h-40 w-full rounded-xl" />
          </div>
        </div>
      )}

      {order && (
        <div className="border border-[#e5e5e5] rounded-2xl p-6 md:p-8 bg-white space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-gray-100">
            <div>
              <h2 className="text-lg font-bold text-black">{order.orderNumber}</h2>
              <p className="text-xs text-gray-500">
                Order Date: {new Date(order.createdAt).toDateString()} · Payment:{' '}
                <strong className="uppercase">{order.paymentStatus}</strong> · Carrier:{' '}
                {order.trackingCarrier || 'UPS Express'} · Tracking: <strong>{order.trackingNumber || 'Pending'}</strong>
              </p>
              {order.paymentStatus === 'refunded' && (
                <p className="text-xs text-emerald-700 font-semibold mt-0.5">
                  Refunded: ${(order.refundAmount || order.total).toLocaleString()}
                </p>
              )}
            </div>
            <span className="px-3.5 py-1 rounded-full bg-black text-white text-xs font-bold uppercase">
              {order.status.replace('_', ' ')}
            </span>
          </div>

          {/* Progress Stepper */}
          {order.status !== 'cancelled' && (
            <div className="grid grid-cols-5 gap-2 py-3">
              {STEPS.map((st, idx) => {
                const done = activeStepIdx >= idx;
                return (
                  <div key={st} className="text-center">
                    <div
                      className={`h-1.5 rounded-full mb-2 ${done ? 'bg-black' : 'bg-gray-200'}`}
                    />
                    <span className={`text-[10px] font-bold uppercase tracking-wider ${done ? 'text-black' : 'text-gray-400'}`}>
                      {st}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap gap-3">
            {['pending', 'confirmed'].includes(order.status) && (
              <>
                <button
                  onClick={() => setEditingAddress(!editingAddress)}
                  className="px-4 py-2 rounded-[8px] border border-black text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5 hover:bg-gray-100"
                >
                  <MapPin size={14} /> Change Delivery Address
                </button>
                <button
                  type="button"
                  onClick={() => setCancelModalOpen(true)}
                  className="px-4 py-2 rounded-[8px] border border-red-600 text-red-600 text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5 hover:bg-red-50 cursor-pointer"
                >
                  <XCircle size={14} /> Cancel Order
                </button>
              </>
            )}
            {order.status === 'delivered' && (
              <Link
                href={`/returns?order=${order.orderNumber}`}
                className="px-4 py-2 rounded-[8px] bg-black text-white text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5"
              >
                <RotateCcw size={14} /> Request Return / Refund
              </Link>
            )}
          </div>

          {editingAddress && (
            <form onSubmit={handleUpdateAddress} className="p-4 bg-[#f6f6f8] rounded-xl space-y-3">
              <p className="text-xs font-bold uppercase">Update Pre-Dispatch Shipping Address</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  value={newStreet}
                  onChange={(e) => setNewStreet(e.target.value)}
                  className="h-10 px-3 text-sm bg-white border rounded-[6px]"
                  placeholder="New street address"
                  required
                />
                <input
                  value={newCity}
                  onChange={(e) => setNewCity(e.target.value)}
                  className="h-10 px-3 text-sm bg-white border rounded-[6px]"
                  placeholder="City"
                  required
                />
              </div>
              <button type="submit" className="sapphire-btn-primary">Save New Address</button>
            </form>
          )}

          {/* Timeline & Address */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-black mb-3 flex items-center gap-1.5">
                <Truck size={14} /> Shipment Timeline
              </h3>
              <div className="space-y-3 border-l-2 border-gray-200 pl-4">
                {[...order.statusHistory].reverse().map((ev, i) => (
                  <div key={i} className="relative">
                    <span className="w-2.5 h-2.5 rounded-full bg-black absolute -left-[21px] top-1" />
                    <p className="text-xs font-bold uppercase text-black">{ev.status.replace('_', ' ')}</p>
                    {ev.note && <p className="text-xs text-[#555555]">{ev.note}</p>}
                    <p className="text-[11px] text-gray-400">{new Date(ev.timestamp).toLocaleString()}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <div className="p-4 bg-[#f9f9f9] rounded-xl text-xs space-y-1">
                <p className="font-bold uppercase tracking-wider text-black mb-1 flex items-center gap-1.5">
                  <Package size={13} /> Shipping Destination
                </p>
                <p className="font-semibold text-black">{order.shippingAddress.name}</p>
                <p className="text-gray-600">{order.shippingAddress.street}</p>
                <p className="text-gray-600">{order.shippingAddress.city}, {order.shippingAddress.province}</p>
                <p className="text-gray-600">{order.shippingAddress.phone}</p>
              </div>

              <div className="p-4 bg-[#f9f9f9] rounded-xl text-xs space-y-2">
                <p className="font-bold uppercase tracking-wider text-black">Items ({order.items.length})</p>
                {order.items.map((item, idx) => (
                  <div key={idx} className="flex justify-between">
                    <span>{item.name} ({item.size}) × {item.quantity}</span>
                    <strong>${(item.price * item.quantity).toLocaleString()}</strong>
                  </div>
                ))}
                <div className="border-t pt-2 flex justify-between font-bold text-black">
                  <span>Order Total</span>
                  <span>${order.total.toLocaleString()}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="mt-8 border border-neutral-200 bg-neutral-50 p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-neutral-600 mb-1">
            AI Order &amp; Delivery Assistant
          </p>
          <p className="text-sm font-semibold text-neutral-900">
            Parcel delayed, need to change address, or want a refund?
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            {
              label: 'Check Delay with AI',
              prompt: order
                ? `My order ${order.orderNumber} has not arrived yet. Can you check it?`
                : 'My order has not arrived yet. Can you check it?',
            },
            {
              label: 'Change Delivery Address',
              prompt: order
                ? `Can I change my delivery address for order ${order.orderNumber}?`
                : 'Can I change my delivery address?',
            },
            {
              label: 'Request Refund',
              prompt: order
                ? `I want a refund for order ${order.orderNumber}`
                : 'I want a refund for my order',
            },
          ].map((btn) => (
            <button
              key={btn.label}
              type="button"
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent('shopassist:open-chat', { detail: { prompt: btn.prompt } })
                )
              }
              className="text-xs px-3.5 py-2 bg-white border border-neutral-300 text-neutral-900 hover:bg-neutral-900 hover:text-white transition font-semibold"
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function TrackOrderPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-[1000px] mx-auto px-4 md:px-8 py-12 space-y-6">
          <SkeletonBox className="h-8 w-56 mx-auto" />
          <SkeletonBox className="h-11 max-w-lg mx-auto rounded-[10px]" />
          <SkeletonBox className="h-64 w-full rounded-2xl" />
        </div>
      }
    >
      <TrackOrderContent />
    </Suspense>
  );
}
