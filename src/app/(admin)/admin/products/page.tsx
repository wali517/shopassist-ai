'use client';

import { useCallback, useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { Plus, Search, Edit, Trash2, Eye, Package } from 'lucide-react';
import { notifyStoreSync, subscribeStoreSync } from '@/lib/sync';
import SafeImage from '@/components/ui/SafeImage';
import toast from 'react-hot-toast';

interface AdminProduct {
  _id: string;
  name: string;
  slug: string;
  sku: string;
  price: number;
  stock: number;
  isActive: boolean;
  images: string[];
  category?: { name?: string; slug?: string };
}

export default function AdminProductsPage() {
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/products?includeInactive=true&limit=100', { cache: 'no-store' });
      const json = await res.json();
      setProducts(json.data || []);
    } catch {
      toast.error('Failed to load products');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => load());
    return subscribeStoreSync((topic) => {
      if (topic === 'all' || topic === 'products' || topic === 'orders') {
        void load();
      }
    });
  }, [load]);

  const filtered = useMemo(() => {
    return products.filter((p) => {
      const matchSearch =
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.sku.toLowerCase().includes(search.toLowerCase());
      const matchStatus =
        statusFilter === 'All' ||
        (statusFilter === 'active' && p.isActive) ||
        (statusFilter === 'inactive' && !p.isActive);
      return matchSearch && matchStatus;
    });
  }, [products, search, statusFilter]);

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Delete "${name}" permanently from MongoDB?`)) return;
    const res = await fetch(`/api/products/${id}`, { method: 'DELETE' });
    const json = await res.json();
    if (json.success) {
      notifyStoreSync('products');
      toast.success('Product deleted & synced');
      setProducts((prev) => prev.filter((p) => p._id !== id));
    } else {
      toast.error(json.error || 'Failed to delete');
    }
  };

  const toggleActive = async (p: AdminProduct) => {
    const res = await fetch(`/api/products/${p._id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !p.isActive }),
    });
    const json = await res.json();
    if (json.success) {
      notifyStoreSync('products');
      toast.success(`Product ${!p.isActive ? 'activated' : 'deactivated'} on storefront`);
      setProducts((prev) => prev.map((item) => (item._id === p._id ? json.data : item)));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-black uppercase tracking-[0.06em]">
            Products Catalog ({filtered.length})
          </h2>
          <p className="text-xs text-[#666666]">
            Live MongoDB inventory synced directly with storefront.
          </p>
        </div>
        <Link
          href="/admin/products/new"
          className="flex items-center gap-2 bg-black hover:bg-neutral-800 text-white px-4 py-2.5 rounded-[10px] text-xs font-semibold uppercase tracking-wider"
        >
          <Plus className="w-4 h-4" /> Add New Product
        </Link>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex items-center gap-2 bg-white border border-[#e5e5e5] rounded-[10px] px-3.5 py-2.5 flex-1">
          <Search className="w-4 h-4 text-neutral-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by product name or SKU..."
            className="bg-transparent text-sm text-black placeholder-neutral-400 outline-none flex-1"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-white border border-[#e5e5e5] text-black text-sm rounded-[10px] px-4 py-2.5 outline-none"
        >
          <option value="All">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      <div className="bg-white border border-[#e5e5e5] rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="border-b border-[#efefef] text-[#666666] bg-[#fafafa] uppercase tracking-wider text-[10px]">
              <tr>
                <th className="p-4">Product</th>
                <th className="p-4">Category</th>
                <th className="p-4">Price</th>
                <th className="p-4">Stock</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f2f2f2]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-neutral-500">
                    Loading products from MongoDB...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-12 text-center text-neutral-500">
                    <Package className="w-8 h-8 mx-auto mb-2 opacity-40" /> No products match filter
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p._id} className="hover:bg-[#fafafa]">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <SafeImage
                          src={p.images?.[0]}
                          alt={p.name}
                          className="w-10 h-12 object-cover rounded bg-neutral-100 border border-[#ececec] shrink-0"
                        />
                        <div>
                          <div className="text-black font-semibold">{p.name}</div>
                          <div className="text-[#666666] text-[11px]">{p.sku}</div>
                        </div>
                      </div>
                    </td>
                    <td className="p-4 text-[#444444]">{p.category?.name || '—'}</td>
                    <td className="p-4 text-black font-semibold">Rs. {p.price.toLocaleString()}</td>
                    <td className="p-4">
                      <span
                        className={
                          p.stock === 0
                            ? 'text-red-600 font-bold'
                            : p.stock <= 5
                              ? 'text-amber-600 font-bold'
                              : 'text-emerald-700 font-bold'
                        }
                      >
                        {p.stock === 0 ? 'Out of stock' : p.stock}
                      </span>
                    </td>
                    <td className="p-4">
                      <button
                        type="button"
                        onClick={() => toggleActive(p)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${p.isActive
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-neutral-100 text-neutral-600 border border-neutral-200'
                          }`}
                      >
                        {p.isActive ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center justify-end gap-2">
                        <a
                          href={`/products/${p.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 text-neutral-400 hover:text-black rounded-lg hover:bg-neutral-100"
                          title="Open on Storefront (New Tab)"
                        >
                          <Eye className="w-4 h-4" />
                        </a>
                        <Link
                          href={`/admin/products/${p._id}/edit`}
                          className="p-1.5 text-neutral-400 hover:text-black rounded-lg hover:bg-neutral-100"
                          title="Edit"
                        >
                          <Edit className="w-4 h-4" />
                        </Link>
                        <button
                          onClick={() => handleDelete(p._id, p.name)}
                          className="p-1.5 text-neutral-400 hover:text-red-600 rounded-lg hover:bg-red-50 cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
