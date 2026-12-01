'use client';

import React, { useEffect, useMemo, useState, Suspense } from 'react';
import SafeImage from '@/components/ui/SafeImage';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { loadStripe } from '@stripe/stripe-js';
import {
  Elements,
  CardNumberElement,
  CardExpiryElement,
  CardCvcElement,
  useStripe,
  useElements,
} from '@stripe/react-stripe-js';
import { CreditCard, Lock, Truck, AlertCircle, CheckCircle2, MapPin } from 'lucide-react';
import { useCart, useStoreData } from '@/components/providers/Providers';
import { notifyStoreSync } from '@/lib/sync';
import { getTabSession } from '@/lib/tabAuth';
import Breadcrumb from '@/components/store/Breadcrumb';
import Input from '@/components/ui/Input';
import toast from 'react-hot-toast';

const STRIPE_ELEMENT_STYLE = {
  base: {
    fontSize: '14px',
    fontFamily: 'Montserrat, sans-serif',
    color: '#222222',
    '::placeholder': { color: '#9ca3af' },
  },
  invalid: {
    color: '#dc2626',
  },
};

interface ShippingFormState {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  street: string;
  city: string;
  province: string;
  postalCode: string;
  notes: string;
}

function StripeCardOnlyForm({
  shipping,
  shippingValid,
  total,
  couponCode,
  onOrderSuccess,
}: {
  shipping: ShippingFormState;
  shippingValid: boolean;
  total: number;
  couponCode: string;
  onOrderSuccess: (orderNumber: string) => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const { state, clearCart } = useCart();

  const [processing, setProcessing] = useState(false);
  const [cardError, setCardError] = useState('');
  const [cardReady, setCardReady] = useState({ number: false, expiry: false, cvc: false });

  const allCardFieldsComplete = cardReady.number && cardReady.expiry && cardReady.cvc;
  const payButtonDisabled = !stripe || !elements || !shippingValid || !allCardFieldsComplete || processing || state.items.length === 0;

  const handlePayNow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (payButtonDisabled || !stripe || !elements) return;

    const cardNumberEl = elements.getElement(CardNumberElement);
    if (!cardNumberEl) return;

    setProcessing(true);
    setCardError('');

    try {
      // 1. Create pending Order & Stripe PaymentIntent in MongoDB
      const sessionRes = await fetch('/api/payment/create-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: state.items.map((i) => ({
            product: i.productId,
            quantity: i.quantity,
            size: i.size,
            color: i.color,
          })),
          shippingAddress: {
            name: `${shipping.firstName} ${shipping.lastName}`.trim(),
            email: shipping.email,
            phone: shipping.phone,
            street: shipping.street,
            city: shipping.city,
            province: shipping.province,
            postalCode: shipping.postalCode,
          },
          notes: shipping.notes,
          couponCode,
        }),
      });
      const sessionJson = await sessionRes.json();
      if (!sessionJson.success || !sessionJson.clientSecret) {
        throw new Error(sessionJson.error || 'Could not initiate payment');
      }

      // 2. Confirm Card Payment using ONLY Card Number, Expiry & CVC elements
      const result = await stripe.confirmCardPayment(sessionJson.clientSecret, {
        payment_method: {
          card: cardNumberEl,
        },
      });

      if (result.error) {
        const errMsg = result.error.message || 'Card payment declined.';
        await fetch('/api/payment/confirm', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            orderId: sessionJson.orderId,
            paymentIntentId: sessionJson.paymentIntentId,
            declined: true,
            declineReason: errMsg,
          }),
        }).catch(() => {});
        notifyStoreSync('orders');
        setCardError(errMsg);
        toast.error(errMsg);
        setProcessing(false);
        return;
      }

      if (result.paymentIntent?.status === 'succeeded') {
        // 3. Verify & finalize order in MongoDB + trigger confirmation email
        const confirmRes = await fetch('/api/payment/confirm', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            orderId: sessionJson.orderId,
            paymentIntentId: result.paymentIntent.id,
          }),
        });
        const confirmJson = await confirmRes.json();
        if (!confirmRes.ok || !confirmJson.success) {
          throw new Error(confirmJson.error || 'Could not confirm Stripe payment');
        }
        clearCart();
        notifyStoreSync('orders');
        toast.success(`Payment successful! Order ${sessionJson.orderNumber} confirmed.`);
        onOrderSuccess(sessionJson.orderNumber);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Payment error';
      setCardError(msg);
      toast.error(msg);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <form onSubmit={handlePayNow} className="space-y-4">
      <div className="p-4 border border-gray-300 rounded-xl bg-white space-y-3.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-black flex items-center gap-2">
            <CreditCard size={15} /> Card Details (Number · Expiry · CVC)
          </span>
          <span className="text-[11px] text-gray-500 flex items-center gap-1">
            <Lock size={11} /> Encrypted by Stripe
          </span>
        </div>

        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1">
            Card Number
          </label>
          <div className="h-11 px-3.5 flex items-center border border-[#d4d4d4] rounded-[6px] bg-white focus-within:border-black">
            <CardNumberElement
              className="w-full"
              options={{ style: STRIPE_ELEMENT_STYLE, showIcon: true }}
              onChange={(ev) => {
                setCardReady((p) => ({ ...p, number: ev.complete }));
                if (ev.error) setCardError(ev.error.message);
                else setCardError('');
              }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1">
              Expiry Date
            </label>
            <div className="h-11 px-3.5 flex items-center border border-[#d4d4d4] rounded-[6px] bg-white focus-within:border-black">
              <CardExpiryElement
                className="w-full"
                options={{ style: STRIPE_ELEMENT_STYLE }}
                onChange={(ev) => {
                  setCardReady((p) => ({ ...p, expiry: ev.complete }));
                  if (ev.error) setCardError(ev.error.message);
                  else setCardError('');
                }}
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1">
              CVC
            </label>
            <div className="h-11 px-3.5 flex items-center border border-[#d4d4d4] rounded-[6px] bg-white focus-within:border-black">
              <CardCvcElement
                className="w-full"
                options={{ style: STRIPE_ELEMENT_STYLE }}
                onChange={(ev) => {
                  setCardReady((p) => ({ ...p, cvc: ev.complete }));
                  if (ev.error) setCardError(ev.error.message);
                  else setCardError('');
                }}
              />
            </div>
          </div>
        </div>

        {cardError && (
          <p className="text-xs text-red-600 flex items-center gap-1.5 pt-1">
            <AlertCircle size={13} /> {cardError}
          </p>
        )}
      </div>

      {/* Website Pay Button connected directly to Stripe Card Elements */}
      <button
        type="submit"
        disabled={payButtonDisabled}
        className="w-full h-12 rounded-[10px] bg-[#222222] hover:bg-black text-white text-sm font-semibold uppercase tracking-[0.12em] transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
      >
        {processing ? (
          <>
            <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            Processing Payment...
          </>
        ) : (
          <>
            <Lock size={15} /> Pay Rs. {total.toLocaleString()}
          </>
        )}
      </button>
      {!shippingValid && (
        <p className="text-[11px] text-amber-700 text-center">
          Complete all required shipping details above and enter card number, expiry, and CVC to enable Pay.
        </p>
      )}
    </form>
  );
}

function CheckoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session } = useSession();
  const { state, subtotal, clearCart } = useCart();
  const { settings } = useStoreData();

  const [selectedMethod, setSelectedMethod] = useState<'stripe' | 'cod'>('stripe');
  const [codProcessing, setCodProcessing] = useState(false);
  const [savedAddresses, setSavedAddresses] = useState<
    { label: string; street: string; city: string; province: string; postalCode?: string; isDefault?: boolean }[]
  >([]);
  const [saveNewAddress, setSaveNewAddress] = useState(false);

  const tabSession = getTabSession();
  const isCustomerSession = Boolean(
    session?.user &&
      (session.user as { role?: string }).role !== 'admin' &&
      tabSession?.role !== 'admin'
  );

  const publishableKey = settings.stripePublishableKey || process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || '';
  const freeThreshold = settings.freeShippingThreshold;
  const stdShippingCost = settings.standardShippingCost;
  const stripeEnabled = settings.stripeEnabled;
  const codEnabled = settings.codEnabled;
  const paymentMethod: 'stripe' | 'cod' | 'none' =
    selectedMethod === 'stripe' && stripeEnabled
      ? 'stripe'
      : selectedMethod === 'cod' && codEnabled
        ? 'cod'
        : stripeEnabled
          ? 'stripe'
          : codEnabled
            ? 'cod'
            : 'none';

  const couponCode = searchParams.get('coupon') || '';
  const [shippingForm, setShipping] = useState<ShippingFormState>({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    street: '',
    city: 'Lahore',
    province: 'Punjab',
    postalCode: '',
    notes: '',
  });

  useEffect(() => {
    if (!isCustomerSession) return;
    let active = true;
    fetch('/api/account/profile', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => {
        if (!active || !j?.success || !j?.data) return;
        const addrs = Array.isArray(j.data.addresses) ? j.data.addresses : [];
        setSavedAddresses(addrs);
        const def = addrs.find((a: { isDefault?: boolean }) => a.isDefault) || addrs[0];
        setShipping((prev) => ({
          ...prev,
          phone: prev.phone || j.data.phone || '',
          street: prev.street || def?.street || '',
          city: prev.street ? prev.city : def?.city || prev.city,
          province: prev.street ? prev.province : def?.province || prev.province,
          postalCode: prev.postalCode || def?.postalCode || '',
        }));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isCustomerSession]);

  const sessionParts = isCustomerSession ? (session?.user?.name || '').split(' ') : [];
  const shipping: ShippingFormState = {
    ...shippingForm,
    firstName: shippingForm.firstName || sessionParts[0] || '',
    lastName: shippingForm.lastName || sessionParts.slice(1).join(' ') || '',
    email: shippingForm.email || (isCustomerSession ? session?.user?.email || '' : ''),
  };

  const persistAddressIfRequested = async () => {
    if (!isCustomerSession || !saveNewAddress || !shipping.street.trim()) return;
    const alreadyExists = savedAddresses.some(
      (a) => a.street.toLowerCase() === shipping.street.trim().toLowerCase()
    );
    if (alreadyExists) return;
    const updated = [
      ...savedAddresses,
      {
        label: 'Checkout Address',
        street: shipping.street.trim(),
        city: shipping.city.trim(),
        province: shipping.province.trim(),
        postalCode: shipping.postalCode.trim(),
        isDefault: savedAddresses.length === 0,
      },
    ];
    await fetch('/api/account/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ addresses: updated }),
    }).catch(() => {});
  };

  const stripePromise = useMemo(
    () => (publishableKey ? loadStripe(publishableKey) : null),
    [publishableKey]
  );

  const discount = couponCode.toUpperCase() === 'WELCOME10' ? Math.round(subtotal * 0.1) : 0;
  const shippingFee = subtotal >= freeThreshold || subtotal === 0 ? 0 : stdShippingCost;
  const total = Math.max(0, subtotal - discount + shippingFee);

  const shippingValid = Boolean(
    shipping.firstName.trim() &&
    shipping.email.trim() &&
    shipping.phone.trim() &&
    shipping.street.trim() &&
    shipping.city.trim() &&
    shipping.province.trim()
  );

  const handleCODOrder = async () => {
    if (!shippingValid || state.items.length === 0) {
      toast.error('Please complete all required shipping details.');
      return;
    }
    setCodProcessing(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: state.items.map((i) => ({
            product: i.productId,
            quantity: i.quantity,
            size: i.size,
            color: i.color,
          })),
          shippingAddress: {
            name: `${shipping.firstName} ${shipping.lastName}`.trim(),
            email: shipping.email,
            phone: shipping.phone,
            street: shipping.street,
            city: shipping.city,
            province: shipping.province,
            postalCode: shipping.postalCode,
          },
          paymentMethod: 'cod',
          notes: shipping.notes,
          couponCode,
        }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'Failed to place order');
      await persistAddressIfRequested();
      clearCart();
      notifyStoreSync('orders');
      toast.success(`Order ${json.data.orderNumber} confirmed!`);
      router.push(`/checkout/success?order=${json.data.orderNumber}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Order failed');
    } finally {
      setCodProcessing(false);
    }
  };

  if (state.items.length === 0) {
    return (
      <div className="max-w-[900px] mx-auto px-4 py-20 text-center">
        <h1 className="sapphire-section-heading text-2xl mb-3">Your Bag Is Empty</h1>
        <p className="text-sm text-gray-500 mb-6">Add items to proceed to checkout.</p>
        <Link href="/products" className="sapphire-btn-primary">
          Shop Collections
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-[1320px] mx-auto px-4 md:px-8 pb-20">
      <Breadcrumb items={[{ label: 'Bag', href: '/cart' }, { label: 'Checkout' }]} />

      <h1 className="sapphire-section-heading text-2xl md:text-3xl my-6">Checkout</h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Left: Shipping + Card-Only Stripe Payment */}
        <div className="lg:col-span-7 space-y-8">
          {/* Step 1: Shipping Information */}
          <div className="border border-[#e5e5e5] rounded-xl p-6 bg-white space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-[0.12em] text-black pb-2 border-b border-gray-100">
              1. Contact & Shipping Information
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="First Name *"
                value={shipping.firstName}
                onChange={(e) => setShipping({ ...shipping, firstName: e.target.value })}
                placeholder="First name"
                required
              />
              <Input
                label="Last Name"
                value={shipping.lastName}
                onChange={(e) => setShipping({ ...shipping, lastName: e.target.value })}
                placeholder="Last name"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Email Address *"
                type="email"
                value={shipping.email}
                onChange={(e) => setShipping({ ...shipping, email: e.target.value })}
                placeholder="you@example.com"
                required
              />
              <Input
                label="Phone Number *"
                value={shipping.phone}
                onChange={(e) => setShipping({ ...shipping, phone: e.target.value })}
                placeholder="+92 300 0000000"
                required
              />
            </div>

            {isCustomerSession && savedAddresses.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#444444] flex items-center gap-1.5">
                  <MapPin size={12} /> Saved Addresses
                </p>
                <div className="flex flex-wrap gap-2">
                  {savedAddresses.map((addr, idx) => (
                    <button
                      key={`${addr.label}-${idx}`}
                      type="button"
                      onClick={() =>
                        setShipping((prev) => ({
                          ...prev,
                          street: addr.street,
                          city: addr.city,
                          province: addr.province,
                          postalCode: addr.postalCode || '',
                        }))
                      }
                      className={`px-3 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                        shipping.street === addr.street
                          ? 'border-black bg-black text-white'
                          : 'border-[#e5e5e5] bg-[#f9f9fb] text-[#222222] hover:border-black'
                      }`}
                    >
                      <span className="font-semibold">{addr.label}:</span> {addr.street}, {addr.city}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <Input
              label="Street Address *"
              value={shipping.street}
              onChange={(e) => setShipping({ ...shipping, street: e.target.value })}
              placeholder="Street address, house / flat / sector"
              required
            />

            {isCustomerSession && (
              <label className="flex items-center gap-2 text-xs text-[#444444] cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveNewAddress}
                  onChange={(e) => setSaveNewAddress(e.target.checked)}
                />
                Save this delivery address to my account
              </label>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input
                label="City *"
                value={shipping.city}
                onChange={(e) => setShipping({ ...shipping, city: e.target.value })}
                required
              />
              <Input
                label="Province *"
                value={shipping.province}
                onChange={(e) => setShipping({ ...shipping, province: e.target.value })}
                required
              />
              <Input
                label="Postal Code"
                value={shipping.postalCode}
                onChange={(e) => setShipping({ ...shipping, postalCode: e.target.value })}
                placeholder="54792"
              />
            </div>
          </div>

          {/* Step 2: Payment Method */}
          <div className="border border-[#e5e5e5] rounded-xl p-6 bg-white space-y-5">
            <h2 className="text-sm font-bold uppercase tracking-[0.12em] text-black pb-2 border-b border-gray-100">
              2. Payment Method
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {stripeEnabled && (
                <button
                  type="button"
                  onClick={() => setSelectedMethod('stripe')}
                  className={`p-3.5 rounded-xl border text-left flex items-center gap-3 transition-all ${paymentMethod === 'stripe' ? 'border-black bg-gray-50 ring-1 ring-black' : 'border-gray-200 hover:border-gray-400'
                    }`}
                >
                  <CreditCard size={18} />
                  <div>
                    <p className="text-xs font-bold uppercase">Stripe Card</p>
                    <p className="text-[11px] text-gray-500">Card Number, Exp &amp; CVC</p>
                  </div>
                </button>
              )}

              {codEnabled && (
                <button
                  type="button"
                  onClick={() => setSelectedMethod('cod')}
                  className={`p-3.5 rounded-xl border text-left flex items-center gap-3 transition-all ${paymentMethod === 'cod' ? 'border-black bg-gray-50 ring-1 ring-black' : 'border-gray-200 hover:border-gray-400'
                    }`}
                >
                  <Truck size={18} />
                  <div>
                    <p className="text-xs font-bold uppercase">Cash on Delivery</p>
                    <p className="text-[11px] text-gray-500">Pay at your doorstep</p>
                  </div>
                </button>
              )}
            </div>

            {paymentMethod === 'none' ? (
              <div className="p-4 border border-red-200 bg-red-50 rounded-xl text-xs text-red-700">
                Both Stripe and Cash on Delivery are currently disabled in Admin Settings.
              </div>
            ) : paymentMethod === 'stripe' ? (
              stripePromise ? (
                <Elements stripe={stripePromise}>
                  <StripeCardOnlyForm
                    shipping={shipping}
                    shippingValid={shippingValid}
                    total={total}
                    couponCode={couponCode}
                    onOrderSuccess={async (num) => {
                      await persistAddressIfRequested();
                      router.push(`/checkout/success?order=${num}`);
                    }}
                  />
                </Elements>
              ) : (
                <div className="space-y-4">
                  <div className="p-4 border border-amber-200 bg-amber-50 rounded-xl text-xs text-amber-900 space-y-2">
                    <p className="font-bold flex items-center gap-1.5">
                      <AlertCircle size={15} /> Stripe Publishable Key Required for Live Card Inputs
                    </p>
                    <p>
                      Add your <code>NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...</code> in{' '}
                      <code>.env.local</code> or save it in{' '}
                      <Link href="/admin/settings" className="underline font-semibold">
                        Admin Settings → Payments
                      </Link>{' '}
                      to activate live Stripe Card Number / Expiry / CVC inputs.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled
                    className="w-full h-12 rounded-[10px] bg-[#222222] text-white text-sm font-semibold uppercase tracking-[0.12em] opacity-40 cursor-not-allowed"
                  >
                    Pay Rs. {total.toLocaleString()} (Card Fields Disabled Until Publishable Key Added)
                  </button>
                </div>
              )
            ) : (
              <button
                type="button"
                onClick={handleCODOrder}
                disabled={!shippingValid || codProcessing}
                className="w-full h-12 rounded-[10px] bg-[#222222] hover:bg-black text-white text-sm font-semibold uppercase tracking-[0.12em] transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {codProcessing ? 'Confirming Order...' : (
                  <>
                    <CheckCircle2 size={16} /> Place COD Order — Rs. {total.toLocaleString()}
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Right: Order Summary */}
        <div className="lg:col-span-5">
          <div className="bg-[#f6f6f8] border border-[#e5e5e5] rounded-xl p-6 space-y-4 sticky top-24">
            <h2 className="text-sm font-bold uppercase tracking-[0.12em] text-black pb-3 border-b border-gray-200">
              Order Summary ({state.items.reduce((s, i) => s + i.quantity, 0)} Items)
            </h2>

            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {state.items.map((item) => (
                <div key={item.id} className="flex gap-3 items-center">
                  <SafeImage src={item.image} alt={item.name} className="w-14 h-16 object-cover bg-white border shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-black truncate">{item.name}</p>
                    <p className="text-[11px] text-gray-500">
                      {item.size} × {item.quantity}
                    </p>
                  </div>
                  <p className="text-xs font-bold text-black">Rs. {(item.price * item.quantity).toLocaleString()}</p>
                </div>
              ))}
            </div>

            <div className="border-t border-gray-200 pt-4 space-y-2 text-sm">
              <div className="flex justify-between text-[#444444]">
                <span>Subtotal</span>
                <span>Rs. {subtotal.toLocaleString()}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-emerald-700 font-medium">
                  <span>Discount (WELCOME10)</span>
                  <span>-Rs. {discount.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between text-[#444444]">
                <span>Shipping</span>
                <span>{shippingFee === 0 ? 'FREE' : `Rs. ${shippingFee.toLocaleString()}`}</span>
              </div>
              <div className="flex justify-between text-base font-bold text-black pt-3 border-t border-gray-200">
                <span>Total</span>
                <span>Rs. {total.toLocaleString()}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm text-gray-500">Loading checkout...</div>}>
      <CheckoutContent />
    </Suspense>
  );
}
