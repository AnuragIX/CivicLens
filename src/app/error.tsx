'use client';

import { useEffect } from 'react';
import { AlertTriangle, ArrowLeft, RotateCcw } from 'lucide-react';
import { CivicButton } from '@/components/CivicButton';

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
    <div className="mx-auto max-w-xl px-4 py-16">
      <div className="civic-neu-card flex flex-col items-center p-8 text-center sm:p-10">
        <div className="civic-neu-inset mb-4 flex h-12 w-12 items-center justify-center rounded-full text-amber-700 dark:text-amber-300">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold text-civic-ink dark:text-slate-100">
          Something went wrong loading this view
        </h1>
        <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">
          CivicLens caught an unexpected error so the exhibition app can recover
          gracefully. You can retry or return to the verified issues feed.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <CivicButton
            variant="amber"
            size="md"
            icon={RotateCcw}
            onClick={reset}
          >
            Try Again
          </CivicButton>
          <CivicButton href="/explore" variant="slate" size="md" icon={ArrowLeft}>
            Back to Explore
          </CivicButton>
        </div>
      </div>
    </div>
  );
}
