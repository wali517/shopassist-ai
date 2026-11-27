'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2, PackageCheck, Mail } from 'lucide-react';
import { useStoreData } from '@/components/providers/Providers';

interface OrderSummary {
  orderNumber: string;
  total: number;
  status: string;
  paymentStatus: string;
  estimatedDelivery?: string;
  trackingNumber?: string;
  shippingAddress: { name: string; street: string; city: string };
}

function SuccessContent() {
  const searchParams = useSearchParams();
  const { settings } = useStoreData();
  const orderNumber = searchParams.get('order') || '';
  const [order, setOrder] = useState<OrderSummary | null>(null);

  useEffect(() => {
    if (!orderNumber) return;
    fetch(`/api/orders/track?order=${encodeURIComponent(orderNumber)}`)
      .then((r) => r.json())
      .then((j) => {
        if (j.success) setOrder(j.data);
      })
      .catch(() => {});
  }, [orderNumber]);

  return (
    <div className="max-w-[700px] mx-auto px-4 py-16 text-center">
      <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto mb-5">
        <CheckCircle2 size={36} />
      </div>
      <h1 className="sapphire-section-heading text-2xl md:text-3xl mb-2">Order Confirmed</h1>
      <p className="text-sm text-[#555555] mb-6">
        Thank you for shopping with <strong>{settings.storeName}</strong>. Your order has been recorded in our system.
      </p>

      {orderNumber && (
        <div className="border border-[#e5e5e5] rounded-xl p-6 bg-[#f6f6f8] text-left space-y-3 mb-8">
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Order Number</span>
            <span className="font-bold text-black">{orderNumber}</span>
          </div>
          {order && (
            <>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Status</span>
                <span className="font-semibold uppercase text-black">{order.status}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Tracking Number</span>
                <span className="font-semibold text-black">{order.trackingNumber || 'Assigning soon'}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Estimated Delivery</span>
                <span className="font-semibold text-black">
                  {order.estimatedDelivery ? new Date(order.estimatedDelivery).toDateString() : '5-7 business days'}
                </span>
              </div>
              <div className="flex justify-between text-sm pt-2 border-t border-gray-200">
                <span className="font-bold text-black">Total Paid</span>
                <span className="font-bold text-black">Rs. {order.total.toLocaleString()}</span>
              </div>
            </>
          )}
          <p className="text-xs text-[#666666] flex items-center gap-1.5 pt-2">
            <Mail size={13} /> Order confirmation email logged & dispatched to your email address.
          </p>
        </div>
      )}

      <div className="flex flex-wrap justify-center gap-3">
        <Link href={`/track-order?order=${encodeURIComponent(orderNumber)}`} className="sapphire-btn-primary gap-2">
          <PackageCheck size={15} /> Track Your Order
        </Link>
        <Link
          href="/products"
          className="h-10 px-6 rounded-[10px] border border-black bg-white text-black text-xs font-semibold uppercase tracking-wider flex items-center justify-center hover:bg-gray-100"
        >
          Continue Shopping
        </Link>
      </div>
    </div>
  );
}

export default function CheckoutSuccessPage() {
  return (
    <Suspense fallback={<div className="p-16 text-center text-sm">Loading confirmation...</div>}>
      <SuccessContent />
    </Suspense>
  );
}
