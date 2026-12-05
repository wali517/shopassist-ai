'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Save, Mail, Lock, CreditCard, Bot, Store, LayoutTemplate } from 'lucide-react';
import { notifyStoreSync } from '@/lib/sync';
import { markTabSession } from '@/lib/tabAuth';
import AdminPagination from '@/components/admin/AdminPagination';
import { AdminDetailSkeleton } from '@/components/ui/Skeletons';
import toast from 'react-hot-toast';

type SettingsTab = 'general' | 'cms' | 'payments' | 'email' | 'security' | 'ai' | 'emaillogs';
const VALID_TABS: SettingsTab[] = ['general', 'cms', 'payments', 'email', 'security', 'ai', 'emaillogs'];

function AdminSettingsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const urlTab = searchParams.get('tab') as SettingsTab | null;
  const tab: SettingsTab = urlTab && VALID_TABS.includes(urlTab) ? urlTab : 'general';
  const setTab = (nextTab: SettingsTab) => {
    router.replace(`/admin/settings?tab=${nextTab}`, { scroll: false });
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [settings, setSettings] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [storefront, setStorefront] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [emailLogs, setEmailLogs] = useState<any[]>([]);
  const [emailPage, setEmailPage] = useState(1);
  const [emailPageSize, setEmailPageSize] = useState(20);
  const [adminEmail, setAdminEmail] = useState('');
  const [passwords, setPasswords] = useState({ current: '', next: '', confirm: '' });

  const reloadAdminSettingsAndLogs = async () => {
    const [s, e] = await Promise.all([
      fetch('/api/settings', { cache: 'no-store' }).then((r) => r.json()),
      fetch('/api/emails', { cache: 'no-store' }).then((r) => r.json()),
    ]);
    if (s.data) {
      setSettings(s.data);
      if (s.data.adminEmail) setAdminEmail(s.data.adminEmail);
    }
    if (e.data) setEmailLogs(e.data);
  };

  useEffect(() => {
    Promise.all([
      fetch('/api/settings', { cache: 'no-store' }).then((r) => r.json()),
      fetch('/api/storefront', { cache: 'no-store' }).then((r) => r.json()),
      fetch('/api/emails', { cache: 'no-store' }).then((r) => r.json()),
    ]).then(([s, sf, e]) => {
      if (s.data) {
        setSettings(s.data);
        if (s.data.adminEmail) setAdminEmail(s.data.adminEmail);
      }
      if (sf.data) setStorefront(sf.data);
      if (e.data) setEmailLogs(e.data);
    });
  }, []);

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    });
    const j = await res.json();
    if (j.success) {
      await reloadAdminSettingsAndLogs();
      notifyStoreSync('settings');
      toast.success('Settings saved & synced with storefront!');
    } else toast.error(j.error || 'Failed to save');
  };

  const saveStorefront = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storefront) return;
    const res = await fetch('/api/storefront', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        logoUrl: storefront.logoUrl,
        searchSuggestions: storefront.searchSuggestions,
        chatbotGreeting: storefront.chatbotGreeting,
        heroSlides: storefront.heroSlides,
        policies: storefront.policies,
      }),
    });
    const j = await res.json();
    if (j.success) {
      setStorefront(j.data);
      notifyStoreSync('storefront');
      toast.success('Storefront CMS updated & synced!');
    } else toast.error(j.error || 'Failed to save CMS');
  };

  const changeAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwords.next && passwords.next !== passwords.confirm) {
      toast.error('Passwords do not match');
      return;
    }
    const emailChanged =
      adminEmail.trim().toLowerCase() &&
      adminEmail.trim().toLowerCase() !== (settings?.adminEmail || '').toLowerCase();
    if (!passwords.next && !emailChanged) {
      toast.error('Enter a new email or new password to update');
      return;
    }
    const res = await fetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        adminCurrentPassword: passwords.current,
        ...(emailChanged ? { adminNewEmail: adminEmail.trim().toLowerCase() } : {}),
        ...(passwords.next ? { adminNewPassword: passwords.next } : {}),
      }),
    });
    const j = await res.json();
    if (j.success) {
      toast.success('Admin credentials updated!');
      if (j.adminEmail) {
        setAdminEmail(j.adminEmail);
        setSettings((prev: Record<string, unknown>) => ({ ...prev, adminEmail: j.adminEmail }));
        markTabSession('admin', j.adminEmail, j.adminName);
      }
      setPasswords({ current: '', next: '', confirm: '' });
    } else {
      toast.error(j.error || 'Credentials update failed');
    }
  };

  if (!settings) return <AdminDetailSkeleton />;

  return (
    <div className="space-y-6 w-full">
      <div className="hidden lg:flex lg:flex-wrap gap-2 pb-1">
        {[
          { id: 'general', label: 'Store & Shipping', icon: Store },
          { id: 'cms', label: 'Storefront CMS', icon: LayoutTemplate },
          { id: 'payments', label: 'Stripe & Payments', icon: CreditCard },
          { id: 'email', label: 'SMTP Email Config', icon: Mail },
          { id: 'ai', label: 'AI Assistant', icon: Bot },
          { id: 'security', label: 'Admin Password', icon: Lock },
          { id: 'emaillogs', label: `Email Logs (${emailLogs.length})`, icon: Mail },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as typeof tab)}
            className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-[10px] text-xs font-semibold cursor-pointer transition-colors shrink-0 ${
              tab === t.id
                ? 'bg-black text-white'
                : 'bg-white border border-[#e5e5e5] text-[#555555] hover:border-black hover:text-black'
            }`}
          >
            <t.icon className="w-3.5 h-3.5" /> {t.label}
          </button>
        ))}
      </div>

      {tab === 'cms' && storefront ? (
        <form
          onSubmit={saveStorefront}
          className="bg-white border border-[#e5e5e5] rounded-2xl p-6 space-y-5 text-sm shadow-xs"
        >
          <div>
            <h2 className="text-black font-semibold text-sm uppercase tracking-wider">
              Storefront &amp; Chatbot Content
            </h2>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1.5">
              Store Logo URL (/shopassist-logo.svg uses ShopAssist AI Brand Mark)
            </label>
            <input
              value={storefront.logoUrl || '/shopassist-logo.svg'}
              onChange={(e) => setStorefront({ ...storefront, logoUrl: e.target.value })}
              className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1.5">
              Primary Hero Slide Heading
            </label>
            <input
              value={storefront.heroSlides?.[0]?.heading || ''}
              onChange={(e) => {
                const nextSlides = [...(storefront.heroSlides || [])];
                if (nextSlides[0]) {
                  nextSlides[0] = { ...nextSlides[0], heading: e.target.value };
                  setStorefront({ ...storefront, heroSlides: nextSlides });
                }
              }}
              className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1.5">
              Search Drawer Suggestion Tags (comma separated)
            </label>
            <input
              value={(storefront.searchSuggestions || []).join(', ')}
              onChange={(e) =>
                setStorefront({
                  ...storefront,
                  searchSuggestions: e.target.value
                    .split(',')
                    .map((x: string) => x.trim())
                    .filter(Boolean),
                })
              }
              className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1.5">
              AI Chatbot Opening Greeting
            </label>
            <textarea
              rows={3}
              value={storefront.chatbotGreeting || ''}
              onChange={(e) => setStorefront({ ...storefront, chatbotGreeting: e.target.value })}
              className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
            />
          </div>

          <button
            type="submit"
            className="bg-black hover:bg-neutral-800 text-white px-5 py-2.5 rounded-[10px] text-xs font-semibold uppercase tracking-wider flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" /> Save CMS Content
          </button>
        </form>
      ) : tab === 'security' ? (
        <form
          onSubmit={changeAdminPassword}
          className="bg-white border border-[#e5e5e5] rounded-2xl p-4 sm:p-6 space-y-4 w-full text-sm shadow-xs"
        >
          <h2 className="text-black font-semibold text-sm uppercase tracking-wider">
            Admin Account &amp; Password Settings
          </h2>
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1">
              Admin Email
            </label>
            <input
              type="email"
              required
              placeholder="Admin Email"
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
            />
          </div>
          <input
            type="password"
            required
            placeholder="Current Password (required to save changes)"
            value={passwords.current}
            onChange={(e) => setPasswords({ ...passwords, current: e.target.value })}
            className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
          />
          <input
            type="password"
            minLength={6}
            placeholder="New Password (optional if only changing email)"
            value={passwords.next}
            onChange={(e) => setPasswords({ ...passwords, next: e.target.value })}
            className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
          />
          <input
            type="password"
            placeholder="Confirm New Password"
            value={passwords.confirm}
            onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })}
            className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
          />
          <button
            type="submit"
            className="bg-black hover:bg-neutral-800 text-white px-5 py-2.5 rounded-[10px] text-xs font-semibold uppercase tracking-wider cursor-pointer"
          >
            Update Admin Password
          </button>
        </form>
      ) : tab === 'emaillogs' ? (
        <div className="bg-white border border-[#e5e5e5] rounded-2xl overflow-hidden shadow-xs">
          <div className="p-4 border-b border-[#efefef] text-black font-semibold text-sm uppercase tracking-wider">
            Triggered Order, Tracking, Cancel &amp; Return Emails ({emailLogs.length})
          </div>
          <div className="divide-y divide-[#f2f2f2]">
            {emailLogs
              .slice(
                (Math.min(emailPage, Math.max(1, Math.ceil(emailLogs.length / Math.max(1, emailPageSize)))) - 1) *
                  emailPageSize,
                Math.min(emailPage, Math.max(1, Math.ceil(emailLogs.length / Math.max(1, emailPageSize)))) *
                  emailPageSize
              )
              .map((log) => (
                <div key={log._id} className="p-4 text-xs flex flex-wrap justify-between gap-3">
                  <div>
                    <p className="text-black font-semibold">{log.subject}</p>
                    <p className="text-[#666666]">
                      To: {log.to} · Type: {log.type} · Ref: {log.orderNumber || log.referenceNumber || '—'}
                    </p>
                    {log.error && <p className="text-red-600 text-[11px] mt-1">{log.error}</p>}
                  </div>
                  <div className="text-right">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] uppercase font-bold ${
                        log.status === 'sent'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : log.status === 'failed'
                          ? 'bg-red-50 text-red-700 border border-red-200'
                          : 'bg-[#f4f4f6] text-black border border-[#e5e5e5]'
                      }`}
                    >
                      {log.status}
                    </span>
                    <p className="text-neutral-500 mt-1">
                      {new Date(log.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))}
          </div>
          <AdminPagination
            page={Math.min(emailPage, Math.max(1, Math.ceil(emailLogs.length / Math.max(1, emailPageSize))))}
            pageSize={emailPageSize}
            totalItems={emailLogs.length}
            itemLabel="emails"
            onPageChange={setEmailPage}
            onPageSizeChange={(sz) => {
              setEmailPageSize(sz);
              setEmailPage(1);
            }}
          />
        </div>
      ) : (
        <form
          onSubmit={saveSettings}
          className="bg-white border border-[#e5e5e5] rounded-2xl p-6 space-y-4 text-sm shadow-xs"
        >
          {tab === 'general' && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1">
                    Store Name (Synced to Footer &amp; Contact)
                  </label>
                  <input
                    value={settings.storeName || ''}
                    onChange={(e) => setSettings({ ...settings, storeName: e.target.value })}
                    className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1">
                    Support Email (Synced to Footer &amp; Contact)
                  </label>
                  <input
                    value={settings.supportEmail || ''}
                    onChange={(e) => setSettings({ ...settings, supportEmail: e.target.value })}
                    className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1">
                    Support Phone (Synced to Footer &amp; Contact)
                  </label>
                  <input
                    value={settings.supportPhone || ''}
                    onChange={(e) => setSettings({ ...settings, supportPhone: e.target.value })}
                    className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1">
                    Flagship Address (Synced to Contact Page)
                  </label>
                  <input
                    value={settings.address || ''}
                    onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                    className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1">
                    Free Shipping Threshold ($)
                  </label>
                  <input
                    type="number"
                    value={settings.freeShippingThreshold}
                    onChange={(e) =>
                      setSettings({ ...settings, freeShippingThreshold: Number(e.target.value) })
                    }
                    className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1">
                    Standard Shipping ($)
                  </label>
                  <input
                    type="number"
                    value={settings.standardShippingCost}
                    onChange={(e) =>
                      setSettings({ ...settings, standardShippingCost: Number(e.target.value) })
                    }
                    className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1">
                    Return Window (Days)
                  </label>
                  <input
                    type="number"
                    value={settings.returnWindowDays}
                    onChange={(e) =>
                      setSettings({ ...settings, returnWindowDays: Number(e.target.value) })
                    }
                    className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
                  />
                </div>
              </div>
            </>
          )}

          {tab === 'payments' && (
            <div className="space-y-4">
              <h2 className="text-black font-semibold text-sm uppercase tracking-wider">
                Payment Methods
              </h2>
              <div className="flex flex-wrap gap-3 text-xs">
                <button
                  type="button"
                  onClick={() =>
                    setSettings({ ...settings, stripeEnabled: !settings.stripeEnabled })
                  }
                  className={`px-4 py-2.5 rounded-[10px] border font-semibold transition-colors cursor-pointer ${
                    settings.stripeEnabled
                      ? 'bg-black text-white border-black'
                      : 'bg-white text-[#444444] border-[#d4d4d4] hover:border-black'
                  }`}
                >
                  {settings.stripeEnabled ? '✓ Stripe Card Payments Enabled' : 'Enable Stripe Card Payments'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSettings({ ...settings, codEnabled: !settings.codEnabled })
                  }
                  className={`px-4 py-2.5 rounded-[10px] border font-semibold transition-colors cursor-pointer ${
                    settings.codEnabled
                      ? 'bg-black text-white border-black'
                      : 'bg-white text-[#444444] border-[#d4d4d4] hover:border-black'
                  }`}
                >
                  {settings.codEnabled ? '✓ Cash on Delivery Enabled' : 'Enable Cash on Delivery'}
                </button>
              </div>
            </div>
          )}

          {tab === 'email' && (
            <div className="space-y-5">
              <div
                className={`p-3.5 rounded-xl border text-xs ${
                  settings.smtpConfigured
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}
              >
                {settings.smtpConfigured ? (
                  <span>
                    <strong>SMTP Email Ready ✓</strong> — Live delivery active for{' '}
                    <strong>{settings.effectiveSmtpUser}</strong> across all orders, returns, tickets,
                    admin replies, welcome &amp; newsletter flows.
                  </span>
                ) : (
                  <span>
                    <strong>Action Needed for Live Gmail Delivery:</strong>{' '}
                    {settings.envEmailPassConfigured
                      ? 'SMTP Pass Key is loaded from .env.local (`EMAIL_PASS`). Enter your Gmail email address in SMTP User below and click Save!'
                      : 'Enter both SMTP User (Gmail email) and your 16-character SMTP App Password below (or in .env.local) and click Save.'}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1">
                    SMTP Host
                  </label>
                  <input
                    value={settings.smtpHost || ''}
                    onChange={(e) => setSettings({ ...settings, smtpHost: e.target.value })}
                    className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1">
                    SMTP Port
                  </label>
                  <input
                    type="number"
                    value={settings.smtpPort || 587}
                    onChange={(e) => setSettings({ ...settings, smtpPort: Number(e.target.value) })}
                    className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1">
                    SMTP User (Gmail / SMTP Email)
                  </label>
                  <input
                    type="email"
                    value={settings.smtpUser || ''}
                    placeholder="your-gmail@gmail.com"
                    onChange={(e) => setSettings({ ...settings, smtpUser: e.target.value })}
                    className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1">
                    SMTP App Password
                  </label>
                  <input
                    type="password"
                    value={settings.smtpPass || ''}
                    placeholder={
                      settings.envEmailPassConfigured
                        ? 'Configured in .env.local (override here if needed)'
                        : 'Enter SMTP app password'
                    }
                    onChange={(e) => setSettings({ ...settings, smtpPass: e.target.value })}
                    className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1">
                    Reply-To / From Display Address
                  </label>
                  <input
                    value={settings.smtpFrom || ''}
                    onChange={(e) => setSettings({ ...settings, smtpFrom: e.target.value })}
                    className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {tab === 'ai' && (
            <div className="space-y-4">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1">
                  Assistant Display Name
                </label>
                <input
                  value={settings.aiBotName}
                  onChange={(e) => setSettings({ ...settings, aiBotName: e.target.value })}
                  className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-[#333333] cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.aiEnabled}
                  onChange={(e) => setSettings({ ...settings, aiEnabled: e.target.checked })}
                />{' '}
                Enable AI Customer Support Chat Widget
              </label>
            </div>
          )}

          <button
            type="submit"
            className="bg-black hover:bg-neutral-800 text-white px-5 py-2.5 rounded-[10px] text-xs font-semibold uppercase tracking-wider flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" /> Save Settings
          </button>
        </form>
      )}
    </div>
  );
}

export default function AdminSettingsPage() {
  return (
    <Suspense fallback={<AdminDetailSkeleton />}>
      <AdminSettingsContent />
    </Suspense>
  );
}
