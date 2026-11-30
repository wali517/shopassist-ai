import ProductsClient from '@/components/store/ProductsClient';
import { getServerProductsList } from '@/lib/serverStore';

export const dynamic = 'force-dynamic';

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const pick = (k: string) => {
    const v = sp[k];
    return typeof v === 'string' ? v : Array.isArray(v) ? v[0] : undefined;
  };

  const initialQuery = {
    category: pick('category'),
    minPrice: pick('minPrice'),
    maxPrice: pick('maxPrice'),
    size: pick('size'),
    color: pick('color'),
    search: pick('search'),
    sale: pick('sale'),
    featured: pick('featured'),
    sort: pick('sort') || 'createdAt_desc',
    page: Math.max(1, Number.parseInt(pick('page') || '1', 10) || 1),
  };

  const { products, total, pages } = await getServerProductsList({
    ...initialQuery,
    limit: 16,
  });

  const queryKey = JSON.stringify(initialQuery);

  return (
    <ProductsClient
      key={queryKey}
      initialProducts={products}
      initialTotal={total}
      initialPages={pages}
      initialQuery={initialQuery}
    />
  );
}
