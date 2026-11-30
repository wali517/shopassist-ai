'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Save, Mail, XCircle, ExternalLink } from 'lucide-react';
import { notifyStoreSync, subscribeStoreSync } from '@/lib/sync';
import ConfirmModal from '@/components/ui/ConfirmModal';
import { AdminDetailSkeleton } from '@/components/ui/Skeletons';
import toast from 'react-hot-toast';

export default function AdminOrderDetailPage() {
  const params = useParams<{ id: string }>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [order, setOrder] = useState<any>(null);
  const [status, setStatus] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [trackingCarrier, setTrackingCarrier] = useState('TCS Express');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const loadOrder = () => {
    fetch(`/api/orders/${params.id}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => {
        if (j.data) {
          setOrder(j.data);
          setStatus(j.data.status);
          setPaymentStatus(j.data.paymentStatus);
          setTrackingNumber(j.data.trackingNumber || '');
          setTrackingCarrier(j.data.trackingCarrier || 'TCS Express');
        }
      });
  };

  useEffect(() => {
    loadOrder();
    return subscribeStoreSync((topic) => {
      if (topic === 'all' || topic === 'orders' || topic === 'returns') loadOrder();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/orders/${params.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status,
          paymentStatus,
          trackingNumber,
          trackingCarrier,
          note,
          sendEmail: true,
        }),
      });
      const j = await res.json();
      if (j.success) {
        setOrder(j.data);
        setStatus(j.data.status);
        setPaymentStatus(j.data.paymentStatus);
        setNote('');
        notifyStoreSync('orders');
        notifyStoreSync('returns');
        notifyStoreSync('ai');
        if (j.refunded) {
          toast.success(`Updated & Stripe refund processed (${j.refundReference})`);
        } else if (j.emailStatus?.status === 'sent') {
          toast.success('Order updated & email sent to customer mailbox!');
        } else if (j.emailStatus?.status === 'failed') {
          toast.error(`Order updated, email failed: ${j.emailStatus.error || 'SMTP error'}`);
        } else {
          toast('Order updated & email logged (check SMTP User in Settings)');
        }
      } else {
        toast.error(j.error || 'Failed to update');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = async () => {
    setCancelling(true);
    try {
      const res = await fetch(`/api/orders/${params.id}`, { method: 'DELETE' });
      const j = await res.json();
      if (j.success) {
        setOrder(j.data);
        setStatus(j.data.status);
        setPaymentStatus(j.data.paymentStatus);
        setCancelModalOpen(false);
        notifyStoreSync('orders');
        notifyStoreSync('returns');
        notifyStoreSync('ai');
        toast.success(
          j.refunded
            ? `Order cancelled & automatic Stripe refund issued (${j.refundReference})`
            : 'Order cancelled & cancellation email sent!'
        );
      } else {
        toast.error(j.error || 'Cannot cancel');
      }
    } finally {
      setCancelling(false);
    }
  };

  if (!order) return <AdminDetailSkeleton />;

  return (
    <div className="max-w-5xl space-y-6">
      <ConfirmModal
        open={cancelModalOpen}
        title="Cancel Order?"
        message={`Are you sure you want to cancel order ${order.orderNumber} and restore product stock? A cancellation email will be sent to the customer.`}
        confirmLabel="Cancel Order & Email Customer"
        variant="danger"
        loading={cancelling}
        onCancel={() => setCancelModalOpen(false)}
        onConfirm={() => void handleCancel()}
      />
      <div className="flex items-center justify-between flex-wrap gap-3">
        <Link
          href="/admin/orders"
          className="text-neutral-500 hover:text-black text-xs flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Orders
        </Link>
        <div className="flex items-center gap-3">
          <a
            href={`/track-order?order=${encodeURIComponent(order.orderNumber)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 bg-white border border-[#e5e5e5] hover:border-black text-black rounded-[10px] text-xs font-semibold flex items-center gap-1.5"
          >
            Customer Tracking <ExternalLink className="w-3.5 h-3.5" />
          </a>
          {['pending', 'confirmed'].includes(order.status) && (
            <button
              type="button"
              onClick={() => setCancelModalOpen(true)}
              className="px-4 py-2 bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 rounded-[10px] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <XCircle className="w-4 h-4" /> Cancel Order &amp; Email Customer
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleUpdate}
          className="lg:col-span-7 bg-white border border-[#e5e5e5] rounded-2xl p-6 space-y-4 text-sm shadow-xs"
        >
          <h2 className="text-black font-bold text-lg">{order.orderNumber}</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1">
                Order Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3 py-2.5 text-black focus:border-black outline-none"
              >
                {[
                  'pending',
                  'confirmed',
                  'processing',
                  'shipped',
                  'delivered',
                  'return_requested',
                  'refunded',
                  'cancelled',
                ].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1">
                Payment Status
              </label>
              <select
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value)}
                className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3 py-2.5 text-black focus:border-black outline-none"
              >
                {['pending', 'paid', 'failed', 'refunded'].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1">
                Tracking Number
              </label>
              <input
                value={trackingNumber}
                onChange={(e) => setTrackingNumber(e.target.value)}
                className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3 py-2.5 text-black focus:border-black outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1">
                Courier Carrier
              </label>
              <input
                value={trackingCarrier}
                onChange={(e) => setTrackingCarrier(e.target.value)}
                className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3 py-2.5 text-black focus:border-black outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1">
              Status Update Note (Included in Email)
            </label>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Dispatched via TCS Express"
              className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3 py-2.5 text-black focus:border-black outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="bg-black hover:bg-neutral-800 text-white px-5 py-2.5 rounded-[10px] text-xs font-semibold uppercase tracking-wider flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" /> <Mail className="w-4 h-4" />{' '}
            {saving ? 'Updating...' : 'Update Status & Send Tracking Email'}
          </button>
        </form>

        <div className="lg:col-span-5 bg-white border border-[#e5e5e5] rounded-2xl p-6 space-y-3 text-xs text-[#444444] shadow-xs">
          <h3 className="text-black font-semibold text-sm uppercase tracking-wider">
            Customer &amp; Payment Info
          </h3>
          <p>
            <strong className="text-black">Name:</strong> {order.shippingAddress?.name}
          </p>
          <p>
            <strong className="text-black">Email:</strong>{' '}
            {order.guestEmail || order.shippingAddress?.email || order.user?.email}
          </p>
          <p>
            <strong className="text-black">Phone:</strong> {order.shippingAddress?.phone}
          </p>
          <p>
            <strong className="text-black">Address:</strong> {order.shippingAddress?.street},{' '}
            {order.shippingAddress?.city}
          </p>
          <p>
            <strong className="text-black">Method:</strong> {order.paymentMethod?.toUpperCase()}
          </p>
          {order.stripePaymentIntentId && (
            <p>
              <strong className="text-black">Stripe Intent:</strong> {order.stripePaymentIntentId}
            </p>
          )}
          {order.refundReference && (
            <p className="text-emerald-700">
              <strong className="text-emerald-800">Refund Ref:</strong> {order.refundReference} (Rs.{' '}
              {(order.refundAmount || order.total).toLocaleString()})
            </p>
          )}
          <div className="pt-3 border-t border-[#efefef] space-y-2">
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {order.items.map((item: any, i: number) => (
              <div key={i} className="flex justify-between">
                <span>
                  {item.name} ({item.size}) &times; {item.quantity}
                </span>
                <span className="text-black font-semibold">
                  Rs. {(item.price * item.quantity).toLocaleString()}
                </span>
              </div>
            ))}
            <div className="pt-2 border-t border-[#efefef] flex justify-between text-black font-bold text-sm">
              <span>Total</span>
              <span>Rs. {order.total.toLocaleString()}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
