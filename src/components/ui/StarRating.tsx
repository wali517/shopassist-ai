import { Star } from 'lucide-react';

export default function StarRating({ rating, count }: { rating: number; count?: number }) {
  return (
    <div className="flex items-center gap-1.5">
      <div className="flex items-center gap-0.5">
        {Array.from({ length: 5 }).map((_, i) => (
          <Star
            key={i}
            size={12}
            className={i < Math.round(rating) ? 'fill-black text-black' : 'text-gray-300 fill-gray-200'}
          />
        ))}
      </div>
      {count !== undefined && <span className="text-[11px] text-[#666666]">({count})</span>}
    </div>
  );
}
