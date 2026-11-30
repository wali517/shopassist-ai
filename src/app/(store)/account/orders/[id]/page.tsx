'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';
import Link from 'next/link';
import Breadcrumb from '@/components/store/Breadcrumb';
import SafeImage from '@/components/ui/SafeImage';
import ConfirmModal from '@/components/ui/ConfirmModal';
import { AdminDetailSkeleton } from '@/components/ui/Skeletons';
import { getTabSession, clearTabSession } from '@/lib/tabAuth';
import { notifyStoreSync, subscribeStoreSync } from '@/lib/sync';
import toast from 'react-hot-toast';

export default function AccountOrderDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { status } = useSession();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const orderId = params?.id;

  const loadOrder = useCallback(() => {
    if (!orderId || status !== 'authenticated') return;
    fetch(`/api/orders/${orderId}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => setOrder(j.data || null))
      .finally(() => setLoading(false));
  }, [orderId, status]);

  useEffect(() => {
    const tab = getTabSession();
    if (status === 'unauthenticated' || (status === 'authenticated' && !tab)) {
      clearTabSession();
      if (status === 'authenticated') void signOut({ redirect: false });
      router.replace('/auth/login');
      return;
    }
    loadOrder();
    return subscribeStoreSync((topic) => {
      if (topic === 'all' || topic === 'orders' || topic === 'returns') {
        loadOrder();
      }
    });
  }, [status, router, loadOrder]);

  const cancelOrder = async () => {
    if (!order) return;
    setCancelling(true);
    try {
      const res = await fetch(`/api/orders/${order._id}`, { method: 'DELETE' });
      const j = await res.json();
      if (j.success) {
        setOrder(j.data);
        setCancelModalOpen(false);
        notifyStoreSync('orders');
        notifyStoreSync('returns');
        notifyStoreSync('ai');
        toast.success(
          j.refunded
            ? `Order cancelled & automatic Stripe refund issued (${j.refundReference})`
            : 'Order cancelled and notification sent.'
        );
      } else {
        toast.error(j.error || 'Could not cancel');
      }
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-[1000px] mx-auto px-4 md:px-8 py-12">
        <AdminDetailSkeleton />
      </div>
    );
  }
  if (!order) return <div className="p-16 text-center text-sm">Order not found.</div>;

  return (
    <div className="max-w-[1000px] mx-auto px-4 md:px-8 pb-20">
      <ConfirmModal
        open={cancelModalOpen}
        title="Cancel Order?"
        message={
          order.paymentMethod === 'stripe' && order.paymentStatus === 'paid'
            ? `Cancel order ${order.orderNumber}? Your Stripe payment of Rs. ${order.total.toLocaleString()} will be refunded automatically.`
            : `Are you sure you want to cancel order ${order.orderNumber}?`
        }
        confirmLabel="Cancel Order"
        variant="danger"
        loading={cancelling}
        onCancel={() => setCancelModalOpen(false)}
        onConfirm={() => void cancelOrder()}
      />

      <Breadcrumb items={[{ label: 'My Account', href: '/account' }, { label: order.orderNumber }]} />

      <div className="py-6 flex flex-wrap items-center justify-between gap-4 border-b border-[#e5e5e5] mb-6">
        <div>
          <h1 className="sapphire-section-heading text-2xl">{order.orderNumber}</h1>
          <p className="text-xs text-gray-500 mt-1">Placed on {new Date(order.createdAt).toDateString()}</p>
        </div>
        <div className="flex gap-2">
          <Link href={`/track-order?order=${order.orderNumber}`} className="px-4 py-2 border border-black rounded-[8px] text-xs font-semibold uppercase">
            Live Tracking
          </Link>
          {['pending', 'confirmed'].includes(order.status) && (
            <button
              type="button"
              onClick={() => setCancelModalOpen(true)}
              className="px-4 py-2 border border-red-600 text-red-600 rounded-[8px] text-xs font-semibold uppercase cursor-pointer"
            >
              Cancel Order
            </button>
          )}
          {order.status === 'delivered' && (
            <Link href={`/returns?order=${order.orderNumber}`} className="px-4 py-2 bg-black text-white rounded-[8px] text-xs font-semibold uppercase">
              Request Return
            </Link>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="border rounded-xl p-5 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider">Items</h2>
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          {order.items.map((item: any, idx: number) => (
            <div key={idx} className="flex items-center gap-3">
              {item.image && <SafeImage src={item.image} alt={item.name} className="w-12 h-14 object-cover bg-gray-100" />}
              <div className="flex-1 text-xs">
                <p className="font-semibold text-black">{item.name}</p>
                <p className="text-gray-500">Size: {item.size} × {item.quantity}</p>
              </div>
              <span className="text-xs font-bold">Rs. {(item.price * item.quantity).toLocaleString()}</span>
            </div>
          ))}
        </div>
        <div className="border rounded-xl p-5 space-y-2 text-xs">
          <h2 className="font-bold uppercase tracking-wider mb-2">Delivery & Payment</h2>
          <p><strong>Status:</strong> {order.status.replace('_', ' ').toUpperCase()}</p>
          <p><strong>Payment:</strong> {order.paymentMethod.toUpperCase()} ({order.paymentStatus.toUpperCase()})</p>
          {order.refundReference && (
            <p className="text-emerald-700"><strong>Refund Reference:</strong> {order.refundReference}</p>
          )}
          <p><strong>Address:</strong> {order.shippingAddress.street}, {order.shippingAddress.city}</p>
          <p className="text-base font-bold pt-2 border-t">Total: Rs. {order.total.toLocaleString()}</p>
        </div>
      </div>
    </div>
  );
}
