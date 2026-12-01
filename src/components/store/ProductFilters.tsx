'use client';

import React, { useState } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { useStoreData } from '@/components/providers/Providers';

interface FilterValues {
  category: string;
  minPrice: string;
  maxPrice: string;
  size: string;
  color: string;
}

interface ProductFiltersProps {
  categories: { name: string; slug: string }[];
  values: FilterValues;
  onChange: (next: FilterValues) => void;
  onReset: () => void;
}

export default function ProductFilters({ categories, values, onChange, onReset }: ProductFiltersProps) {
  const { storefront } = useStoreData();
  const sizes = storefront?.filterOptions?.sizes || [];
  const colors = storefront?.filterOptions?.colors || [];
  const pricePresets = storefront?.filterOptions?.pricePresets || [];
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    category: true,
    price: true,
    size: true,
    color: false,
  });

  const toggle = (key: string) => setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-[#e5e5e5]">
        <span className="text-xs font-bold uppercase tracking-[0.14em] text-black">Filter By</span>
        <button onClick={onReset} className="text-[11px] text-[#666666] hover:text-black underline flex items-center gap-1">
          <X size={12} /> Clear All
        </button>
      </div>

      {/* Category */}
      <div className="border-b border-[#e5e5e5] pb-4">
        <button onClick={() => toggle('category')} className="w-full flex items-center justify-between py-1 text-xs font-semibold uppercase tracking-wider text-black">
          Category
          <ChevronDown size={14} className={`transition-transform ${openSections.category ? 'rotate-180' : ''}`} />
        </button>
        {openSections.category && (
          <div className="mt-2.5 space-y-2">
            <button
              onClick={() => onChange({ ...values, category: 'all' })}
              className={`block text-[13px] ${values.category === 'all' || !values.category ? 'font-bold text-black' : 'text-[#555555] hover:text-black'}`}
            >
              All Collections
            </button>
            {categories.map((c) => (
              <button
                key={c.slug}
                onClick={() => onChange({ ...values, category: c.slug })}
                className={`block text-[13px] ${values.category === c.slug ? 'font-bold text-black' : 'text-[#555555] hover:text-black'}`}
              >
                {c.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Price */}
      <div className="border-b border-[#e5e5e5] pb-4">
        <button onClick={() => toggle('price')} className="w-full flex items-center justify-between py-1 text-xs font-semibold uppercase tracking-wider text-black">
          Price (PKR)
          <ChevronDown size={14} className={`transition-transform ${openSections.price ? 'rotate-180' : ''}`} />
        </button>
        {openSections.price && (
          <div className="mt-3 space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                placeholder="Min"
                value={values.minPrice}
                onChange={(e) => onChange({ ...values, minPrice: e.target.value })}
                className="w-full h-9 px-2.5 text-xs border border-gray-300 rounded outline-none focus:border-black"
              />
              <input
                type="number"
                placeholder="Max"
                value={values.maxPrice}
                onChange={(e) => onChange({ ...values, maxPrice: e.target.value })}
                className="w-full h-9 px-2.5 text-xs border border-gray-300 rounded outline-none focus:border-black"
              />
            </div>
            {pricePresets.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {pricePresets.map((preset) => (
                  <button
                    key={preset.label}
                    onClick={() => onChange({ ...values, minPrice: preset.min, maxPrice: preset.max })}
                    className="text-[11px] px-2.5 py-1 border border-gray-300 rounded hover:border-black text-[#444444]"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Size */}
      {sizes.length > 0 && (
        <div className="border-b border-[#e5e5e5] pb-4">
          <button onClick={() => toggle('size')} className="w-full flex items-center justify-between py-1 text-xs font-semibold uppercase tracking-wider text-black">
            Size
            <ChevronDown size={14} className={`transition-transform ${openSections.size ? 'rotate-180' : ''}`} />
          </button>
          {openSections.size && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {sizes.map((sz) => {
                const active = values.size === sz;
                return (
                  <button
                    key={sz}
                    onClick={() => onChange({ ...values, size: active ? '' : sz })}
                    className={`px-2.5 py-1 text-[11px] rounded-[3px] border transition-colors ${
                      active ? 'bg-black text-white border-black font-semibold' : 'border-gray-300 text-[#444444] hover:border-black'
                    }`}
                  >
                    {sz}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Color */}
      {colors.length > 0 && (
        <div className="pb-2">
          <button onClick={() => toggle('color')} className="w-full flex items-center justify-between py-1 text-xs font-semibold uppercase tracking-wider text-black">
            Colour
            <ChevronDown size={14} className={`transition-transform ${openSections.color ? 'rotate-180' : ''}`} />
          </button>
          {openSections.color && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {colors.map((clr) => {
                const active = values.color === clr;
                return (
                  <button
                    key={clr}
                    onClick={() => onChange({ ...values, color: active ? '' : clr })}
                    className={`px-2.5 py-1 text-[11px] rounded-full border transition-colors ${
                      active ? 'bg-black text-white border-black font-semibold' : 'border-gray-300 text-[#444444] hover:border-black'
                    }`}
                  >
                    {clr}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
