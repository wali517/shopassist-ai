import { unstable_cache } from 'next/cache';
import connectDB from '@/lib/mongodb';
import StoreContent from '@/lib/models/StoreContent';

export interface PolicyDocument {
  id: string;
  slug: string;
  title: string;
  section: string;
  summary: string;
  keywords: string[];
}

const getCachedPolicies = unstable_cache(
  async (): Promise<PolicyDocument[]> => {
    await connectDB();
    const doc = await StoreContent.findOne({ key: 'global' }).select('policies').lean();
    return JSON.parse(JSON.stringify(doc?.policies || [])) as PolicyDocument[];
  },
  ['store-policies'],
  { revalidate: 60, tags: ['storefront'] }
);

export async function getPoliciesFromDB(slug?: string): Promise<PolicyDocument[]> {
  const list = await getCachedPolicies();
  if (!slug) return list;
  return list.filter((p) => p.slug === slug);
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function matchPoliciesFromDB(query: string): Promise<PolicyDocument[]> {
  const policies = await getPoliciesFromDB();
  const q = query.toLowerCase();
  return policies
    .map((p) => ({
      policy: p,
      score: (p.keywords || []).reduce((acc, kw) => {
        const clean = kw.trim().toLowerCase();
        if (!clean) return acc;
        const matched = clean.includes(' ')
          ? q.includes(clean)
          : new RegExp(`\\b${escapeRegex(clean)}\\b`, 'i').test(q);
        return matched ? acc + (clean.includes(' ') ? 2 : 1) : acc;
      }, 0),
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.policy);
}
