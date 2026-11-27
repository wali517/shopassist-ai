'use client';

import { useCallback, useEffect, useState } from 'react';
import { Plus, Edit, Trash2, Save, X, ExternalLink } from 'lucide-react';
import { notifyStoreSync } from '@/lib/sync';
import toast from 'react-hot-toast';

interface CategoryItem {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  image?: string;
  sortOrder: number;
  productCount?: number;
}

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<CategoryItem | null>(null);
  const [form, setForm] = useState({ name: '', slug: '', description: '', image: '', sortOrder: '0' });

  const load = useCallback(() => {
    fetch('/api/categories?includeInactive=true', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => setCategories(j.data || []))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = editing ? `/api/categories/${editing._id}` : '/api/categories';
    const method = editing ? 'PUT' : 'POST';
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, sortOrder: Number(form.sortOrder || 0) }),
    });
    const j = await res.json();
    if (j.success) {
      notifyStoreSync('categories');
      toast.success(editing ? 'Category updated & synced' : 'Category created & synced');
      setEditing(null);
      setForm({ name: '', slug: '', description: '', image: '', sortOrder: '0' });
      load();
    } else {
      toast.error(j.error || 'Failed');
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Delete category "${name}"?`)) return;
    const res = await fetch(`/api/categories/${id}`, { method: 'DELETE' });
    const j = await res.json();
    if (j.success) {
      notifyStoreSync('categories');
      toast.success('Category deleted & synced');
      load();
    } else {
      toast.error(j.error || 'Cannot delete');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7 bg-white border border-[#e5e5e5] rounded-2xl overflow-hidden shadow-xs">
        <div className="p-5 border-b border-[#efefef]">
          <h2 className="text-black font-semibold text-sm uppercase tracking-[0.06em]">
            Categories ({categories.length})
          </h2>
        </div>
        <div className="divide-y divide-[#f2f2f2]">
          {loading ? (
            <p className="p-6 text-xs text-neutral-500">Loading categories...</p>
          ) : (
            categories.map((c) => (
              <div key={c._id} className="p-4 flex items-center justify-between gap-4 hover:bg-[#fafafa]">
                <div className="flex items-center gap-3 min-w-0">
                  {c.image && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={c.image}
                      alt={c.name}
                      className="w-11 h-12 object-cover rounded bg-neutral-100 border border-[#ececec] shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-black truncate">{c.name}</p>
                    <p className="text-xs text-[#666666]">
                      /{c.slug} · {c.productCount || 0} products
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={`/category/${c.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Open category in separate tab"
                    className="p-1.5 text-neutral-400 hover:text-black"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                  <button
                    onClick={() => {
                      setEditing(c);
                      setForm({
                        name: c.name,
                        slug: c.slug,
                        description: c.description || '',
                        image: c.image || '',
                        sortOrder: String(c.sortOrder || 0),
                      });
                    }}
                    className="p-1.5 text-neutral-400 hover:text-black cursor-pointer"
                  >
                    <Edit className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(c._id, c.name)}
                    className="p-1.5 text-neutral-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className="lg:col-span-5 bg-white border border-[#e5e5e5] rounded-2xl p-5 space-y-4 h-fit text-sm shadow-xs"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-black font-semibold text-sm uppercase tracking-[0.06em] flex items-center gap-2">
            <Plus className="w-4 h-4" /> {editing ? 'Edit Category' : 'Add Category'}
          </h3>
          {editing && (
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setForm({ name: '', slug: '', description: '', image: '', sortOrder: '0' });
              }}
              className="text-neutral-500 hover:text-black cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1">Name *</label>
          <input
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1">Slug</label>
          <input
            value={form.slug}
            onChange={(e) => setForm({ ...form, slug: e.target.value })}
            placeholder="auto-generated"
            className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1">Image URL</label>
          <input
            value={form.image}
            onChange={(e) => setForm({ ...form, image: e.target.value })}
            className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444] mb-1">Description</label>
          <textarea
            rows={2}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
          />
        </div>
        <button
          type="submit"
          className="w-full bg-black hover:bg-neutral-800 text-white py-2.5 rounded-[10px] text-xs font-semibold uppercase tracking-[0.12em] flex items-center justify-center gap-2 cursor-pointer"
        >
          <Save className="w-4 h-4" /> {editing ? 'Update Category' : 'Create Category'}
        </button>
      </form>
    </div>
  );
}
