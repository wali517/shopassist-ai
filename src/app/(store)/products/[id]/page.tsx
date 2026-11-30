import ProductDetailClient, { type ProductDetailData } from '@/components/store/ProductDetailClient';
import { getServerProductDetail } from '@/lib/serverStore';

export const dynamic = 'force-dynamic';

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { product, related } = await getServerProductDetail(id);

  return (
    <ProductDetailClient
      key={id}
      slugOrId={id}
      initialProduct={product as unknown as ProductDetailData | null}
      initialRelated={related}
    />
  );
}
