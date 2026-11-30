'use client';

import React from 'react';
import toast, { Toaster, resolveValue } from 'react-hot-toast';
import { CheckCircle2, AlertCircle, Info, Loader2, X } from 'lucide-react';

export default function CustomToaster() {
  return (
    <Toaster position="top-right" gutter={10} toastOptions={{ duration: 3500 }}>
      {(t) => {
        const isSuccess = t.type === 'success';
        const isError = t.type === 'error';
        const isLoading = t.type === 'loading';

        return (
          <div
            className={`max-w-sm w-full bg-white border rounded-2xl shadow-lg px-4 py-3 flex items-start gap-3 transition-all duration-200 ${
              isError
                ? 'border-red-200'
                : isSuccess
                ? 'border-emerald-200'
                : 'border-[#e5e5e5]'
            } ${t.visible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2'}`}
            role="status"
          >
            <div className="shrink-0 mt-0.5">
              {isSuccess ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              ) : isError ? (
                <AlertCircle className="w-4 h-4 text-red-600" />
              ) : isLoading ? (
                <Loader2 className="w-4 h-4 text-black animate-spin" />
              ) : (
                <Info className="w-4 h-4 text-black" />
              )}
            </div>

            <div className="flex-1 min-w-0 text-xs sm:text-[13px] font-medium text-[#222222] leading-snug">
              {resolveValue(t.message, t)}
            </div>

            <button
              type="button"
              onClick={() => toast.dismiss(t.id)}
              aria-label="Dismiss notification"
              className="shrink-0 p-0.5 text-neutral-400 hover:text-black rounded cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      }}
    </Toaster>
  );
}
