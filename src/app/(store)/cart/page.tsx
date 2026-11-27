'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Trash2, Plus, Minus, ArrowRight, ShoppingBag, Tag } from 'lucide-react';
import { useCart, useStoreData } from '@/components/providers/Providers';
import Breadcrumb from '@/components/store/Breadcrumb';
import SafeImage from '@/components/ui/SafeImage';
import toast from 'react-hot-toast';

export default function CartPage() {
  const { state, removeItem, updateQuantity, subtotal } = useCart();
  const { settings } = useStoreData();
  const [coupon, setCoupon] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);

  const discount = appliedCoupon === 'WELCOME10' ? Math.round(subtotal * 0.1) : 0;
  const shipping = subtotal >= settings.freeShippingThreshold || subtotal === 0 ? 0 : settings.standardShippingCost;
  const total = Math.max(0, subtotal - discount + shipping);

  const applyCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (coupon.trim().toUpperCase() === 'WELCOME10') {
      setAppliedCoupon('WELCOME10');
      toast.success('WELCOME10 applied — 10% discount!');
    } else {
      toast.error('Invalid code. Try WELCOME10.');
    }
  };

  return (
    <div className="max-w-[1320px] mx-auto px-4 md:px-8 pb-20">
      <Breadcrumb items={[{ label: 'Shopping Bag' }]} />

      <h1 className="sapphire-section-heading text-2xl md:text-3xl my-6">Shopping Bag</h1>

      {state.items.length === 0 ? (
        <div className="py-20 text-center border border-[#e5e5e5] rounded-xl bg-[#fafafa]">
          <ShoppingBag size={48} className="mx-auto text-gray-300 mb-4" />
          <h2 className="text-base font-bold uppercase tracking-wider text-black">Your Bag Is Empty</h2>
          <p className="text-xs text-[#666666] mt-1 mb-6">Explore our Winter &apos;26 Ready to Wear, Unstitched & WEST collections.</p>
          <Link href="/products" className="sapphire-btn-primary">
            Continue Shopping
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-8 divide-y divide-[#e5e5e5] border-t border-b border-[#e5e5e5]">
            {state.items.map((item) => (
              <div key={item.id} className="py-5 flex gap-4 sm:gap-6 items-center">
                <Link href={`/products/${item.slug}`} className="w-24 aspect-[5/6] bg-gray-100 shrink-0 overflow-hidden">
                  <SafeImage src={item.image} alt={item.name} className="w-full h-full object-cover object-top" />
                </Link>
                <div className="flex-1 min-w-0">
                  <Link href={`/products/${item.slug}`} className="text-sm font-semibold text-black hover:underline">
                    {item.name}
                  </Link>
                  <p className="text-xs text-[#666666] mt-1">
                    Size: {item.size} {item.color ? `· ${item.color}` : ''}
                  </p>
                  <p className="text-sm font-bold text-black mt-2">Rs. {item.price.toLocaleString()}</p>

                  <div className="flex items-center gap-4 mt-3">
                    <div className="inline-flex items-center border border-gray-300 rounded-[6px] h-8">
                      <button
                        onClick={() => (item.quantity > 1 ? updateQuantity(item.id, item.quantity - 1) : removeItem(item.id))}
                        className="px-2.5 h-full hover:bg-gray-100"
                      >
                        <Minus size={12} />
                      </button>
                      <span className="px-3 text-xs font-semibold">{item.quantity}</span>
                      <button onClick={() => updateQuantity(item.id, item.quantity + 1)} className="px-2.5 h-full hover:bg-gray-100">
                        <Plus size={12} />
                      </button>
                    </div>
                    <button
                      onClick={() => removeItem(item.id)}
                      className="text-xs text-gray-500 hover:text-red-600 flex items-center gap-1"
                    >
                      <Trash2 size={13} /> Remove
                    </button>
                  </div>
                </div>
                <div className="text-right font-bold text-sm text-black hidden sm:block">
                  Rs. {(item.price * item.quantity).toLocaleString()}
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-4">
            <div className="bg-[#f6f6f8] border border-[#e5e5e5] rounded-xl p-6 space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-[0.12em] text-black pb-3 border-b border-gray-200">
                Order Summary
              </h2>

              <form onSubmit={applyCode} className="flex gap-2">
                <div className="relative flex-1">
                  <Tag size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    value={coupon}
                    onChange={(e) => setCoupon(e.target.value)}
                    placeholder="Promo code (WELCOME10)"
                    className="w-full h-10 pl-8 pr-3 text-xs bg-white border border-gray-300 rounded-[8px] outline-none focus:border-black"
                  />
                </div>
                <button type="submit" className="px-4 h-10 bg-black text-white rounded-[8px] text-xs font-semibold uppercase">
                  Apply
                </button>
              </form>

              <div className="space-y-2.5 text-sm pt-2">
                <div className="flex justify-between text-[#444444]">
                  <span>Subtotal</span>
                  <span>Rs. {subtotal.toLocaleString()}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-medium">
                    <span>Promo ({appliedCoupon})</span>
                    <span>-Rs. {discount.toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#444444]">
                  <span>Shipping</span>
                  <span>{shipping === 0 ? 'FREE' : `Rs. ${shipping.toLocaleString()}`}</span>
                </div>
                <div className="flex justify-between text-base font-bold text-black pt-3 border-t border-gray-200">
                  <span>Total</span>
                  <span>Rs. {total.toLocaleString()}</span>
                </div>
              </div>

              <Link href={`/checkout${appliedCoupon ? `?coupon=${appliedCoupon}` : ''}`} className="sapphire-btn-primary w-full gap-2">
                Proceed to Checkout <ArrowRight size={15} />
              </Link>
              <Link href="/products" className="block text-center text-xs font-semibold underline text-[#444444] hover:text-black">
                Continue Shopping
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
