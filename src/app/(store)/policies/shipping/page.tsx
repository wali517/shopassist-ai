import Breadcrumb from '@/components/store/Breadcrumb';
import { getPoliciesFromDB } from '@/lib/policies';
import { ensureSeeded } from '@/lib/seed';

export const dynamic = 'force-dynamic';

export default async function ShippingPolicyPage() {
  await ensureSeeded();
  const policies = await getPoliciesFromDB('shipping');

  return (
    <div className="max-w-[900px] mx-auto px-4 md:px-8 pb-20">
      <Breadcrumb items={[{ label: 'Shipping & Payments Policy' }]} />
      <h1 className="sapphire-section-heading text-2xl md:text-3xl my-8">
        Shipping &amp; Payments Policy
      </h1>
      <div className="space-y-6 text-sm text-[#444444] leading-relaxed">
        {policies.map((p) => (
          <section key={p.id} className="border border-[#e5e5e5] rounded-xl p-6 bg-white">
            <h2 className="text-base font-bold uppercase text-black mb-2">{p.title}</h2>
            <p>{p.summary}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
