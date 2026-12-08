'use client';

import React, { useRef, useState } from 'react';
import { Upload, X, Loader2 } from 'lucide-react';
import SafeImage from '@/components/ui/SafeImage';
import toast from 'react-hot-toast';

function readFileAsCompressedDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.onload = () => {
      const rawUrl = String(reader.result || '');
      if (file.type === 'image/svg+xml' || file.size <= 180 * 1024) {
        resolve(rawUrl);
        return;
      }

      const img = new Image();
      img.onerror = () => resolve(rawUrl);
      img.onload = () => {
        const maxDim = 1200;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const outType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        resolve(canvas.toDataURL(outType, 0.85));
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

export default function AdminImageInput({
  label,
  value,
  onChange,
  multiple = false,
  placeholder = 'https://example.com/image.jpg',
}: {
  label: string;
  value: string;
  onChange: (nextValue: string) => void;
  multiple?: boolean;
  placeholder?: string;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const items = multiple
    ? value
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
    : value.trim()
      ? [value.trim()]
      : [];

  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setUploading(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of files) {
        if (!file.type.startsWith('image/')) {
          toast.error(`${file.name} is not an image file`);
          continue;
        }
        if (file.size > 10 * 1024 * 1024) {
          toast.error(`${file.name} exceeds 10MB limit`);
          continue;
        }
        const dataUrl = await readFileAsCompressedDataUrl(file);
        const res = await fetch('/api/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dataUrl, filename: file.name }),
        });
        const json = await res.json();
        if (!res.ok || !json.success || !json.url) {
          toast.error(json.error || `Failed to upload ${file.name}`);
          continue;
        }
        uploadedUrls.push(json.url);
      }

      if (uploadedUrls.length > 0) {
        if (multiple) {
          const next = [...items, ...uploadedUrls].join('\n');
          onChange(next);
        } else {
          onChange(uploadedUrls[0]);
        }
        toast.success(
          uploadedUrls.length === 1
            ? 'Image uploaded from device'
            : `${uploadedUrls.length} images uploaded from device`
        );
      }
    } catch {
      toast.error('Failed to process selected image');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const removeAt = (idx: number) => {
    if (multiple) {
      const next = items.filter((_, i) => i !== idx).join('\n');
      onChange(next);
    } else {
      onChange('');
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#444444]">
          {label}
        </label>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple={multiple}
          onChange={handleFiles}
          className="hidden"
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-[#d4d4d4] hover:border-black bg-white text-black text-[11px] font-semibold uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-60"
        >
          {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
          {uploading ? 'Uploading...' : multiple ? 'Upload Images' : 'Upload Image'}
        </button>
      </div>

      {multiple ? (
        <textarea
          rows={3}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full bg-white border border-[#d4d4d4] rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none"
        />
      ) : (
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full bg-white border border-[#d4d4d4] hover:border-black rounded-[10px] px-3.5 py-2.5 text-black focus:border-black outline-none transition-colors"
        />
      )}

      {items.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {items.map((src, idx) => (
            <div
              key={`${idx}-${src.slice(0, 32)}`}
              className="relative w-16 h-16 rounded-lg border border-[#e5e5e5] overflow-hidden bg-[#f6f6f8] group"
            >
              <SafeImage src={src} alt={`Preview ${idx + 1}`} className="w-full h-full object-cover" />
              <button
                type="button"
                aria-label="Remove image"
                onClick={() => removeAt(idx)}
                className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/75 text-white flex items-center justify-center opacity-90 hover:opacity-100 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
