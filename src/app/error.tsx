'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[CivicLens] Route error caught:', error);
  }, [error]);

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-civic-amber-border bg-civic-amber-bg text-civic-amber">
        <AlertTriangle className="h-6 w-6" aria-hidden="true" />
      </div>
      <h1 className="text-xl font-bold text-civic-ink">
        Something went wrong loading this view
      </h1>
      <p className="mt-2 text-sm text-civic-muted">
        CivicLens caught an unexpected error so the exhibition app can recover
        gracefully. You can retry or return to the verified issues feed.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={reset}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-civic-navy px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-civic-navy-hover"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Try Again</span>
        </button>
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center rounded-lg border border-civic-border bg-civic-surface px-4 py-2 text-sm font-medium text-civic-ink transition-colors hover:bg-slate-50"
        >
          Back to Explore Issues
        </Link>
      </div>
    </div>
  );
}
