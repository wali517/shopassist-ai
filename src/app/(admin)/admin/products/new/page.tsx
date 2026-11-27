'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Save } from 'lucide-react';
import { notifyStoreSync } from '@/lib/sync';
import toast from 'react-hot-toast';

export default function NewProductPage() {
  const router = useRouter();
  const [categories, setCategories] = useState<{ _id: string; name: string }[]>([]);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: '',
    slug: '',
    sku: '',
    price: '',
    comparePrice: '',
    stock: '25',
    category: '',
    subcategory: '',
    material: '',
    careInstructions: '',
    modelInfo: '',
    description: '',
    sizesText: 'XS, S, M, L, XL',
    colorsText: 'Black, Ivory',
    imagesText: '',
    badge: 'NEW IN',
    isFeatured: true,
    isTrending: true,
    isActive: true,
  });

  useEffect(() => {
    fetch('/api/categories?includeInactive=true', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => {
        const list = j.data || [];
        setCategories(list);
        if (list[0]?._id) setForm((f) => ({ ...f, category: list[0]._id }));
      });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        slug: form.slug || undefined,
        sku: form.sku,
        price: Number(form.price),
        comparePrice: form.comparePrice ? Number(form.comparePrice) : undefined,
        stock: Number(form.stock),
        category: form.category,
        subcategory: form.subcategory,
        material: form.material,
        careInstructions: form.careInstructions,
        modelInfo: form.modelInfo,
        description: form.description,
        sizes: form.sizesText.split(',').map((s) => s.trim()).filter(Boolean),
        colors: form.colorsText.split(',').map((c) => c.trim()).filter(Boolean),
        images: form.imagesText.split('\n').map((u) => u.trim()).filter(Boolean),
        badge: form.badge,
        isFeatured: form.isFeatured,
        isTrending: form.isTrending,
        isActive: form.isActive,
      };

      const res = await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'Failed to save product');
      notifyStoreSync('products');
      toast.success('Product created & synced with storefront!');
      router.push('/admin/products');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <Link
          href="/admin/products"
          className="text-neutral-500 hover:text-black text-xs flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Products
        </Link>
        <h2 className="text-lg font-semibold uppercase tracking-[0.06em] text-black">
          Add New Product
        </h2>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#e5e5e5] rounded-2xl p-6 space-y-5 text-sm shadow-xs"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1.5">
              Product Name *
            </label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1.5">
              SKU *
            </label>
            <input
              required
              value={form.sku}
              onChange={(e) => setForm({ ...form, sku: e.target.value })}
              placeholder="SAP-NEW-001"
              className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1.5">
              Category *
            </label>
            <select
              required
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
            >
              {categories.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1.5">
              Price (Rs.) *
            </label>
            <input
              required
              type="number"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
              className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1.5">
              Compare Price
            </label>
            <input
              type="number"
              value={form.comparePrice}
              onChange={(e) => setForm({ ...form, comparePrice: e.target.value })}
              className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1.5">
              Stock *
            </label>
            <input
              required
              type="number"
              value={form.stock}
              onChange={(e) => setForm({ ...form, stock: e.target.value })}
              className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1.5">
            Description *
          </label>
          <textarea
            required
            rows={3}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1.5">
              Sizes (comma separated)
            </label>
            <input
              value={form.sizesText}
              onChange={(e) => setForm({ ...form, sizesText: e.target.value })}
              className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1.5">
              Colors (comma separated)
            </label>
            <input
              value={form.colorsText}
              onChange={(e) => setForm({ ...form, colorsText: e.target.value })}
              className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1.5">
              Fabric / Material
            </label>
            <input
              value={form.material}
              onChange={(e) => setForm({ ...form, material: e.target.value })}
              className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1.5">
            Image URLs (one per line)
          </label>
          <textarea
            rows={3}
            value={form.imagesText}
            onChange={(e) => setForm({ ...form, imagesText: e.target.value })}
            placeholder="https://example.com/product-image.jpg"
            className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-6 text-[#333333] text-xs">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
            />{' '}
            Active on Storefront
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.isFeatured}
              onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
            />{' '}
            Featured
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.isTrending}
              onChange={(e) => setForm({ ...form, isTrending: e.target.checked })}
            />{' '}
            Trending Now
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="bg-black hover:bg-neutral-800 text-white px-6 py-2.5 rounded-[10px] text-xs font-semibold uppercase tracking-wider flex items-center gap-2 cursor-pointer"
        >
          <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Create Product'}
        </button>
      </form>
    </div>
  );
}
