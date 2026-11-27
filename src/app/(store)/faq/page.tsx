import Breadcrumb from '@/components/store/Breadcrumb';
import { getPoliciesFromDB } from '@/lib/policies';
import { ensureSeeded } from '@/lib/seed';

export const dynamic = 'force-dynamic';

export default async function FAQPage() {
  await ensureSeeded();
  const items = await getPoliciesFromDB();

  return (
    <div className="max-w-[960px] mx-auto px-4 md:px-8 pb-20">
      <Breadcrumb items={[{ label: 'FAQs' }]} />
      <h1 className="sapphire-section-heading text-2xl md:text-3xl my-8">Frequently Asked Questions</h1>
      <div className="space-y-4">
        {items.map((p) => (
          <div key={p.id} className="border border-[#e5e5e5] rounded-xl p-6 bg-white">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#666666] mb-1">
              {p.title}
            </p>
            <h2 className="text-base font-bold text-black mb-2">{p.section}</h2>
            <p className="text-sm text-[#444444] leading-relaxed">{p.summary}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
