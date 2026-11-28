'use client';

import React, { useState } from 'react';
import { Mail, Phone, MapPin, CheckCircle2 } from 'lucide-react';
import { useStoreData } from '@/components/providers/Providers';
import { notifyStoreSync } from '@/lib/sync';
import Breadcrumb from '@/components/store/Breadcrumb';
import AskAICta from '@/components/store/AskAICta';
import Input from '@/components/ui/Input';
import toast from 'react-hot-toast';

export default function ContactPage() {
  const { settings } = useStoreData();
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [loading, setLoading] = useState(false);
  const [ticketNumber, setTicketNumber] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (json.success) {
        setTicketNumber(json.data.ticketNumber);
        notifyStoreSync('tickets');
        toast.success(`Support Ticket ${json.data.ticketNumber} created!`);
        setForm({ name: '', email: '', subject: '', message: '' });
      } else {
        toast.error(json.error || 'Could not submit inquiry');
      }
    } catch {
      toast.error('Submission failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-[1100px] mx-auto px-4 md:px-8 pb-20">
      <Breadcrumb items={[{ label: 'Contact Us' }]} />
      <h1 className="sapphire-section-heading text-2xl md:text-3xl my-8">Contact Customer Care</h1>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
        <div className="md:col-span-5 bg-[#f6f6f8] border border-[#e5e5e5] rounded-2xl p-6 space-y-5 text-sm text-[#444444]">
          <h2 className="text-xs font-bold uppercase tracking-wider text-black">{settings.storeName} Customer Care</h2>
          <p className="flex items-start gap-2.5"><MapPin size={17} className="shrink-0 mt-0.5 text-black" /> {settings.address}</p>
          <p className="flex items-center gap-2.5"><Mail size={17} className="shrink-0 text-black" /> {settings.supportEmail}</p>
          <p className="flex items-center gap-2.5"><Phone size={17} className="shrink-0 text-black" /> {settings.supportPhone}</p>
          <p className="text-xs text-[#666666] pt-3 border-t border-gray-200">
            Need instant help? Click the <strong>ShopAssist AI</strong> widget in the bottom right corner for 24/7 order tracking and return processing.
          </p>
        </div>

        <div className="md:col-span-7">
          {ticketNumber ? (
            <div className="border border-emerald-200 bg-emerald-50 rounded-2xl p-8 text-center space-y-3">
              <CheckCircle2 size={36} className="mx-auto text-emerald-700" />
              <h2 className="text-base font-bold text-black">Support Ticket {ticketNumber} Received</h2>
              <p className="text-xs text-[#555555]">Our support team has logged your request and will reply shortly via email.</p>
              <button onClick={() => setTicketNumber('')} className="sapphire-btn-primary">Send Another Message</button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="border border-[#e5e5e5] rounded-2xl p-6 space-y-4 bg-white">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input label="Your Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                <Input label="Email Address *" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
              </div>
              <Input label="Subject *" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} required />
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1.5">Message *</label>
                <textarea
                  rows={4}
                  required
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  className="w-full p-3.5 border border-[#d4d4d4] rounded-[6px] text-sm outline-none focus:border-black"
                />
              </div>
              <button type="submit" disabled={loading} className="sapphire-btn-primary">
                {loading ? 'Submitting...' : 'Create Support Ticket'}
              </button>
            </form>
          )}
        </div>
      </div>

      <AskAICta
        title="Try Instant AI Resolution First"
        subtitle="Track parcels, initiate eligible returns or refunds, update pre-dispatch delivery addresses, or escalate directly to support with a conversation summary."
        prompts={[
          { label: 'My order has not arrived yet', prompt: 'My order has not arrived yet. Can you check it?' },
          { label: 'Request return / refund', prompt: 'I want a refund for my order' },
          { label: 'Change delivery address', prompt: 'Can I change my delivery address?' },
          { label: 'Escalate to specialist', prompt: 'Escalate this to a support specialist' },
        ]}
      />
    </div>
  );
}
