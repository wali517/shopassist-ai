import SearchClient from '@/components/store/SearchClient';
import { getServerProductsList } from '@/lib/serverStore';

export const dynamic = 'force-dynamic';

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = '' } = await searchParams;
  const { products } = await getServerProductsList({ search: q, limit: 24 });

  return <SearchClient key={q} initialQuery={q} initialProducts={products} />;
}
