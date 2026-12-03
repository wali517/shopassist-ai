'use client';

import { useEffect } from 'react';

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Application error:', error.message, error.digest || '');
  }, [error]);

  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center px-4 text-center">
      <h2 className="text-xl font-semibold text-[#222222] mb-2">Something went wrong</h2>
      <p className="text-sm text-gray-600 mb-6 max-w-md">
        We encountered an unexpected error loading this page. Please try reloading.
      </p>
      <button
        type="button"
        onClick={() => reset()}
        className="px-5 py-2.5 bg-[#222222] text-white text-xs font-semibold uppercase tracking-wider rounded hover:bg-black transition-colors cursor-pointer"
      >
        Try Again
      </button>
    </div>
  );
}
