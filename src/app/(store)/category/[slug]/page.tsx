import CategoryClient from '@/components/store/CategoryClient';
import { getServerProductsList } from '@/lib/serverStore';

export const dynamic = 'force-dynamic';

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { products } = await getServerProductsList({ category: slug, limit: 24 });

  return <CategoryClient key={slug} slug={slug} initialProducts={products} />;
}
