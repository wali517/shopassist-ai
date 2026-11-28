import Breadcrumb from '@/components/store/Breadcrumb';
import AskAICta from '@/components/store/AskAICta';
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
      <AskAICta
        title="Ask ShopAssist AI Directly"
        subtitle="Have a specific order, return, refund, availability, or delivery address question? Ask our AI agent now."
        prompts={[
          { label: 'Where is my order?', prompt: 'Where is my order?' },
          { label: 'Can I return this product?', prompt: 'Can I return this product?' },
          { label: 'How do I get a refund?', prompt: 'How do I get a refund?' },
          { label: 'Is this product available?', prompt: 'Show me fragrances in stock' },
          { label: 'Can I change my delivery address?', prompt: 'Can I change my delivery address?' },
        ]}
      />
    </div>
  );
}
