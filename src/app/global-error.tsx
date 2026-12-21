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
    console.error('[CivicLens] Global error caught:', error);
  }, [error]);

  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-[#e6e8ec] px-4 text-[#0f172a] dark:bg-[#151922] dark:text-slate-100">
        <div className="max-w-md rounded-[30px] bg-[#e0e0e0] p-8 text-center shadow-xl dark:bg-[#1d2331]">
          <h1 className="text-lg font-bold text-[#0f172a] dark:text-slate-100">
            CivicLens recovered from a critical error
          </h1>
          <p className="mt-2 text-sm text-[#334155] dark:text-slate-300">
            Your browser data remains safe. Reload this screen to continue.
          </p>
          <button
            type="button"
            onClick={reset}
            className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-full border-2 border-gray-50 bg-gray-50 px-6 py-2.5 text-sm font-semibold text-[#0f172a] shadow-md transition-colors hover:bg-[#1e3a5f] hover:text-white"
          >
            Reload App
          </button>
        </div>
      </body>
    </html>
  );
}
