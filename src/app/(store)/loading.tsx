import { ProductGridSkeleton } from '@/components/ui/Skeletons';

export default function StoreLoading() {
  return (
    <div className="max-w-[1440px] mx-auto px-4 md:px-8 pt-24 pb-20">
      <ProductGridSkeleton count={8} />
    </div>
  );
}
