'use client';

import { useEffect } from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Global error:', error.message, error.digest || '');
  }, [error]);

  return (
    <html lang="en-US">
      <body className="font-sans bg-white text-[#222222] antialiased">
        <div className="min-h-screen flex flex-col items-center justify-center px-4 text-center">
          <h2 className="text-xl font-semibold mb-2">Application Error</h2>
          <p className="text-sm text-gray-600 mb-6 max-w-md">
            A server error occurred while loading the page. Please reload to try again.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            className="px-5 py-2.5 bg-[#222222] text-white text-xs font-semibold uppercase tracking-wider rounded hover:bg-black transition-colors cursor-pointer"
          >
            Reload
          </button>
        </div>
      </body>
    </html>
  );
}
