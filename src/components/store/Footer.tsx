'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Plus, Minus } from 'lucide-react';
import { useStoreData } from '@/components/providers/Providers';

const MASTERCARD_SVG =
  'https://pk.sapphireonline.pk/on/demandware.static/Sites-Sapphire-Site/-/default/dw773fb566/images/online_payment_icons-03.svg';
const VISA_SVG =
  'https://pk.sapphireonline.pk/on/demandware.static/Sites-Sapphire-Site/-/default/dwd105adf9/images/online_payment_icons-01.svg';

export default function Footer() {
  const { settings, storefront } = useStoreData();
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [openCol, setOpenCol] = useState<string | null>(null);

  const mastercardIcon = storefront?.paymentIcons?.mastercard || MASTERCARD_SVG;
  const visaIcon = storefront?.paymentIcons?.visa || VISA_SVG;

  const toggleCol = (col: string) => setOpenCol((prev) => (prev === col ? null : col));

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setStatus('loading');
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json();
      if (res.ok) {
        setStatus('success');
        setMessage(data.message || 'Subscribed to ShopAssist AI updates.');
        setEmail('');
      } else {
        setStatus('error');
        setMessage(data.error || 'Please enter a valid email address.');
      }
    } catch {
      setStatus('error');
      setMessage('Unable to subscribe right now.');
    }
  };

  return (
    <footer className="bg-white border-t border-[#efefef] text-[#222]">
      <div className="max-w-[1440px] mx-auto px-6 md:px-10 py-12 md:py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-10">
          {/* Column 1: CONTACT US */}
          <div className="md:col-span-3 border-b md:border-b-0 border-[#efefef] pb-4 md:pb-0">
            <button
              type="button"
              onClick={() => toggleCol('contact')}
              className="w-full flex items-center justify-between md:cursor-default"
            >
              <h3 className="text-[12px] font-semibold tracking-[0.14em] uppercase text-black">
                CONTACT US
              </h3>
              <span className="md:hidden text-neutral-600">
                {openCol === 'contact' ? <Minus className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              </span>
            </button>
            <div
              className={`${
                openCol === 'contact' ? 'block' : 'hidden'
              } md:block mt-4 space-y-2.5 text-[12px] leading-relaxed text-[#555]`}
            >
              <p>
                ShopAssist AI — {settings.address}
              </p>
              <p>
                <a
                  href={`mailto:${settings.supportEmail}`}
                  className="hover:text-black transition-colors"
                >
                  {settings.supportEmail}
                </a>
              </p>
              <p>+92(0)42 323-882-45</p>
              <p>{settings.supportPhone}</p>
            </div>
          </div>

          {/* Column 2: CUSTOMER CARE */}
          <div className="md:col-span-3 border-b md:border-b-0 border-[#efefef] pb-4 md:pb-0">
            <button
              type="button"
              onClick={() => toggleCol('care')}
              className="w-full flex items-center justify-between md:cursor-default"
            >
              <h3 className="text-[12px] font-semibold tracking-[0.14em] uppercase text-black">
                CUSTOMER CARE
              </h3>
              <span className="md:hidden text-neutral-600">
                {openCol === 'care' ? <Minus className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              </span>
            </button>
            <ul
              className={`${
                openCol === 'care' ? 'block' : 'hidden'
              } md:block mt-4 space-y-2.5 text-[12px] text-[#555] uppercase tracking-[0.04em]`}
            >
              <li>
                <Link href="/faq" className="hover:text-black transition-colors">
                  FAQs
                </Link>
              </li>
              <li>
                <Link href="/policies/returns" className="hover:text-black transition-colors">
                  EXCHANGE &amp; RETURN POLICY
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-black transition-colors">
                  CONTACT US
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: INFORMATION */}
          <div className="md:col-span-2 border-b md:border-b-0 border-[#efefef] pb-4 md:pb-0">
            <button
              type="button"
              onClick={() => toggleCol('info')}
              className="w-full flex items-center justify-between md:cursor-default"
            >
              <h3 className="text-[12px] font-semibold tracking-[0.14em] uppercase text-black">
                INFORMATION
              </h3>
              <span className="md:hidden text-neutral-600">
                {openCol === 'info' ? <Minus className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              </span>
            </button>
            <ul
              className={`${
                openCol === 'info' ? 'block' : 'hidden'
              } md:block mt-4 space-y-2.5 text-[12px] text-[#555] uppercase tracking-[0.04em]`}
            >
              <li>
                <Link href="/products" className="hover:text-black transition-colors">
                  ABOUT US
                </Link>
              </li>
              <li>
                <Link href="/policies/privacy" className="hover:text-black transition-colors">
                  PRIVACY POLICY
                </Link>
              </li>
              <li>
                <Link href="/policies/shipping" className="hover:text-black transition-colors">
                  PAYMENTS
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-black transition-colors">
                  STORE LOCATOR
                </Link>
              </li>
              <li>
                <Link href="/category/unstitched" className="hover:text-black transition-colors">
                  FABRIC GLOSSARY
                </Link>
              </li>
              <li>
                <Link href="/products?featured=true" className="hover:text-black transition-colors">
                  BLOGS
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: NEWSLETTER SIGNUP */}
          <div className="md:col-span-4">
            <h3 className="text-[12px] font-semibold tracking-[0.14em] uppercase text-black">
              NEWSLETTER SIGNUP
            </h3>
            <p className="text-[11px] uppercase tracking-[0.06em] text-[#555] mt-3 mb-3.5">
              Subscribe to our Newsletter for Exclusive Updates
            </p>
            <form onSubmit={handleSubscribe} className="flex gap-2">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Your email address"
                className="flex-1 h-[40px] px-3.5 rounded-[10px] border border-[#dcdcdc] bg-white text-[12px] text-black placeholder:text-neutral-400 focus:outline-none focus:border-black"
              />
              <button
                type="submit"
                disabled={status === 'loading'}
                className="h-[40px] px-5 rounded-[10px] bg-[#222] text-white text-[11px] font-semibold uppercase tracking-[0.12em] hover:bg-black transition-colors cursor-pointer disabled:opacity-60"
              >
                {status === 'loading' ? '...' : 'SUBSCRIBE'}
              </button>
            </form>
            {message && (
              <p
                className={`text-[11px] mt-2 ${
                  status === 'error' ? 'text-red-600' : 'text-emerald-700'
                }`}
              >
                {message}
              </p>
            )}

            {/* Social Media Icons matching live Sapphire */}
            <div className="flex items-center gap-4 mt-5 text-[#222]">
              <a
                href="https://www.facebook.com/sapphiretextiles/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook"
                className="hover:opacity-65 transition-opacity"
              >
                <svg className="w-[18px] h-[18px]" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5z" />
                </svg>
              </a>
              <a
                href="https://www.instagram.com/sapphirepakistan/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
                className="hover:opacity-65 transition-opacity"
              >
                <svg
                  className="w-[18px] h-[18px]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  viewBox="0 0 24 24"
                >
                  <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                </svg>
              </a>
              <a
                href="https://www.youtube.com/c/SapphirePakistan"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="YouTube"
                className="hover:opacity-65 transition-opacity"
              >
                <svg className="w-[19px] h-[19px]" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31.2 31.2 0 0 0 0 12a31.2 31.2 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31.2 31.2 0 0 0 24 12a31.2 31.2 0 0 0-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z" />
                </svg>
              </a>
              <a
                href="https://www.tiktok.com/@sapphire.official"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="TikTok"
                className="hover:opacity-65 transition-opacity"
              >
                <svg className="w-[17px] h-[17px]" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 5.8c-1.5 0-2.8-1.1-3-2.5V5.5h-2.4v9.2c0 1.3-1.1 2.3-2.4 2.3a2.4 2.4 0 0 1 0-4.8c.2 0 .5 0 .7.1V9.9a4.8 4.8 0 0 0-.7-.1A4.8 4.8 0 0 0 6 14.6a4.8 4.8 0 0 0 9.6 0V9.9c1 .7 2.2 1.1 3.4 1.1V8.8z" />
                </svg>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Copyright & Official Payment Badges */}
      <div className="bg-[#F6F6F8] py-4 px-6 md:px-10">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-[11px] uppercase tracking-[0.08em] text-[#555]">
            &copy; COPYRIGHT {new Date().getFullYear()} SHOPASSIST AI
          </p>
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={mastercardIcon} alt="Mastercard" className="h-[24px] w-auto" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={visaIcon} alt="Visa" className="h-[24px] w-auto" />
          </div>
        </div>
      </div>
    </footer>
  );
}
