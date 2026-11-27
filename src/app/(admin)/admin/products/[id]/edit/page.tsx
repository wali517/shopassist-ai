'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Save, ExternalLink } from 'lucide-react';
import { notifyStoreSync } from '@/lib/sync';
import toast from 'react-hot-toast';

export default function EditProductPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [categories, setCategories] = useState<{ _id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [productSlug, setProductSlug] = useState('');
  const [form, setForm] = useState({
    name: '',
    sku: '',
    price: '',
    comparePrice: '',
    stock: '0',
    category: '',
    material: '',
    careInstructions: '',
    description: '',
    sizesText: '',
    colorsText: '',
    imagesText: '',
    badge: '',
    isFeatured: false,
    isTrending: false,
    isActive: true,
  });

  useEffect(() => {
    Promise.all([
      fetch('/api/categories?includeInactive=true', { cache: 'no-store' }).then((r) => r.json()),
      fetch(`/api/products/${params.id}`, { cache: 'no-store' }).then((r) => r.json()),
    ])
      .then(([catJ, prodJ]) => {
        setCategories(catJ.data || []);
        const p = prodJ.data;
        if (p) {
          setProductSlug(p.slug || '');
          setForm({
            name: p.name || '',
            sku: p.sku || '',
            price: String(p.price ?? ''),
            comparePrice: p.comparePrice ? String(p.comparePrice) : '',
            stock: String(p.stock ?? 0),
            category: p.category?._id || p.category || '',
            material: p.material || '',
            careInstructions: p.careInstructions || '',
            description: p.description || '',
            sizesText: (p.sizes || []).join(', '),
            colorsText: (p.colors || []).join(', '),
            imagesText: (p.images || []).join('\n'),
            badge: p.badge || '',
            isFeatured: Boolean(p.isFeatured),
            isTrending: Boolean(p.isTrending),
            isActive: p.isActive !== false,
          });
        }
      })
      .finally(() => setLoading(false));
  }, [params.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/products/${params.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name,
          sku: form.sku,
          price: Number(form.price),
          comparePrice: form.comparePrice ? Number(form.comparePrice) : null,
          stock: Number(form.stock),
          category: form.category,
          material: form.material,
          careInstructions: form.careInstructions,
          description: form.description,
          sizes: form.sizesText.split(',').map((s) => s.trim()).filter(Boolean),
          colors: form.colorsText.split(',').map((c) => c.trim()).filter(Boolean),
          images: form.imagesText.split('\n').map((u) => u.trim()).filter(Boolean),
          badge: form.badge,
          isFeatured: form.isFeatured,
          isTrending: form.isTrending,
          isActive: form.isActive,
        }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'Update failed');
      notifyStoreSync('products');
      toast.success('Product updated & synced with storefront!');
      router.push('/admin/products');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="p-8 text-neutral-500 text-sm">Loading product...</div>;

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <Link
          href="/admin/products"
          className="text-neutral-500 hover:text-black text-xs flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Products
        </Link>
        <div className="flex items-center gap-3">
          {productSlug && (
            <a
              href={`/products/${productSlug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-black font-medium hover:underline flex items-center gap-1"
            >
              Open on Storefront <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
          <h2 className="text-lg font-semibold uppercase tracking-[0.06em] text-black">
            Edit Product
          </h2>
        </div>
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
              Sizes
            </label>
            <input
              value={form.sizesText}
              onChange={(e) => setForm({ ...form, sizesText: e.target.value })}
              className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1.5">
              Colors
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
            Active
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
            Trending
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="bg-black hover:bg-neutral-800 text-white px-6 py-2.5 rounded-[10px] text-xs font-semibold uppercase tracking-wider flex items-center gap-2 cursor-pointer"
        >
          <Save className="w-4 h-4" /> {saving ? 'Updating...' : 'Save Changes'}
        </button>
      </form>
    </div>
  );
}
