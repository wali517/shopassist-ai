import Link from 'next/link';
import Breadcrumb from '@/components/store/Breadcrumb';
import { getPoliciesFromDB } from '@/lib/policies';
import { ensureSeeded } from '@/lib/seed';

export const dynamic = 'force-dynamic';

export default async function ReturnsPolicyPage() {
  await ensureSeeded();
  const policies = await getPoliciesFromDB('returns');

  return (
    <div className="max-w-[900px] mx-auto px-4 md:px-8 pb-20">
      <Breadcrumb items={[{ label: 'Return & Refund Policy' }]} />
      <h1 className="sapphire-section-heading text-2xl md:text-3xl my-8">
        Return &amp; Refund Policy
      </h1>
      <div className="space-y-6 text-sm text-[#444444] leading-relaxed">
        {policies.map((p) => (
          <section
            key={p.id}
            id={p.id === 'refund-1' ? 'refunds' : undefined}
            className="border border-[#e5e5e5] rounded-xl p-6 bg-white"
          >
            <h2 className="text-base font-bold uppercase text-black mb-2">{p.title}</h2>
            <p>{p.summary}</p>
          </section>
        ))}
        <Link href="/returns" className="sapphire-btn-primary">
          Initiate a Return Request
        </Link>
      </div>
    </div>
  );
}
