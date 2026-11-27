'use client';

import React from 'react';
import Link from 'next/link';
import { X, ShoppingBag, Minus, Plus, Trash2 } from 'lucide-react';
import SafeImage from '@/components/ui/SafeImage';
import { useCart, useStoreData } from '@/components/providers/Providers';

export default function CartSidebar() {
  const { state, closeCart, removeItem, updateQuantity, subtotal, itemCount } = useCart();
  const { settings } = useStoreData();

  if (!state.isOpen) return null;

  const freeThreshold = settings.freeShippingThreshold || 2000;
  const remaining = Math.max(0, freeThreshold - subtotal);
  const progress = Math.min(100, Math.round((subtotal / freeThreshold) * 100));

  return (
    <div className="fixed inset-0 z-[80] flex justify-end">
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-[1px]"
        onClick={closeCart}
      />

      <aside className="relative z-10 w-full max-w-[448px] bg-white h-full flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-[#efefef]">
          <div className="flex items-center gap-2.5">
            <h2 className="text-[13px] font-semibold uppercase tracking-[0.14em] text-black">
              SHOPPING BAG
            </h2>
            {itemCount > 0 && (
              <span className="text-[11px] text-neutral-500">({itemCount})</span>
            )}
          </div>
          <button
            type="button"
            onClick={closeCart}
            aria-label="Close shopping bag"
            className="p-1.5 rounded-full hover:bg-neutral-100 text-black cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Free Shipping Bar (Live Settings) */}
        {state.items.length > 0 && (
          <div className="px-6 py-3 bg-[#f9f9f9] border-b border-[#efefef]">
            <p className="text-[11px] text-[#222] mb-1.5">
              {remaining === 0 ? (
                <span className="font-semibold text-emerald-700">
                  You have unlocked Free Shipping!
                </span>
              ) : (
                <>
                  Add <span className="font-semibold">Rs.{remaining.toLocaleString()}</span> more for{' '}
                  <span className="font-semibold">Free Shipping</span>
                </>
              )}
            </p>
            <div className="w-full h-1.5 bg-neutral-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-black transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {/* Items OR Empty Bag State */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {state.items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-10">
              <div className="w-16 h-16 rounded-full bg-[#f6f6f8] flex items-center justify-center mb-4">
                <ShoppingBag className="w-7 h-7 text-neutral-700 stroke-[1.5]" />
              </div>
              <p className="text-[15px] font-semibold text-black mb-1.5">Your Bag is Empty</p>
              <p className="text-[12px] text-neutral-500 max-w-[240px] mb-6">
                Explore Winter &rsquo;26 collections in Ready to Wear, Unstitched, WEST &amp; Fragrances.
              </p>
              <button
                type="button"
                onClick={closeCart}
                className="px-8 py-3 rounded-[10px] bg-black text-white text-[11px] font-semibold uppercase tracking-[0.14em] hover:bg-neutral-800 transition-colors cursor-pointer"
              >
                CONTINUE SHOPPING
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {state.items.map((item) => (
                <div
                  key={item.id}
                  className="flex gap-4 pb-5 border-b border-[#f0f0f0] last:border-b-0"
                >
                  <Link
                    href={`/products/${item.slug || item.productId}`}
                    onClick={closeCart}
                    className="w-20 h-24 bg-neutral-100 rounded-[8px] overflow-hidden shrink-0"
                  >
                    <SafeImage
                      src={item.image}
                      alt={item.name}
                      className="w-full h-full object-cover object-top"
                    />
                  </Link>

                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/products/${item.slug || item.productId}`}
                          onClick={closeCart}
                          className="text-[12px] font-medium uppercase tracking-[0.04em] text-[#222] hover:underline line-clamp-2"
                        >
                          {item.name}
                        </Link>
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          aria-label={`Remove ${item.name}`}
                          className="text-neutral-400 hover:text-red-600 p-0.5 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-neutral-500 mt-1">
                        {item.size && <span>Size: {item.size}</span>}
                        {item.color && <span>• {item.color}</span>}
                      </div>

                      <div className="flex items-center justify-between mt-1.5">
                        <span className="text-[12px] font-semibold text-black">
                          Rs.{item.price.toLocaleString()}
                        </span>
                        <span className="text-[10px] font-medium text-emerald-700">
                          In Stock
                        </span>
                      </div>
                    </div>

                    {/* Black circular Sapphire - 1 + Stepper */}
                    <div className="flex items-center justify-between mt-3">
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.quantity - 1)}
                          aria-label="Decrease quantity"
                          className="w-6 h-6 rounded-full bg-black text-white flex items-center justify-center hover:bg-neutral-800 transition-colors cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="text-[12px] font-medium w-4 text-center text-black">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.quantity + 1)}
                          aria-label="Increase quantity"
                          className="w-6 h-6 rounded-full bg-black text-white flex items-center justify-center hover:bg-neutral-800 transition-colors cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      <span className="text-[12px] font-semibold text-black">
                        Rs.{(item.price * item.quantity).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        {state.items.length > 0 && (
          <div className="px-6 py-5 border-t border-[#efefef] bg-white space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-semibold uppercase tracking-[0.12em] text-black">
                SUBTOTAL
              </span>
              <span className="text-[15px] font-semibold text-black">
                Rs.{subtotal.toLocaleString()}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <Link
                href="/cart"
                onClick={closeCart}
                className="h-[40px] rounded-[10px] border border-black text-black text-[11px] font-semibold uppercase tracking-[0.12em] flex items-center justify-center hover:bg-neutral-50 transition-colors"
              >
                VIEW BAG
              </Link>
              <Link
                href="/checkout"
                onClick={closeCart}
                className="h-[40px] rounded-[10px] bg-black text-white text-[11px] font-semibold uppercase tracking-[0.12em] flex items-center justify-center hover:bg-neutral-800 transition-colors"
              >
                CHECKOUT
              </Link>
            </div>

            <button
              type="button"
              onClick={closeCart}
              className="w-full py-2 text-[11px] font-medium uppercase tracking-[0.12em] text-neutral-600 hover:text-black transition-colors cursor-pointer"
            >
              CONTINUE SHOPPING
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
