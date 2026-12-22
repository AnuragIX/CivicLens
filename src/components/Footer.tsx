'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Cloud, HardDrive, RefreshCw, Shield } from 'lucide-react';
import {
  getStorageMode,
  hasCloudCredentials,
  retryCloudMode,
  subscribeStorageMode,
} from '@/lib/store';
import type { StorageMode } from '@/lib/types';

export function Footer() {
  const [mode, setMode] = useState<StorageMode | null>(null);
  const [canRetryCloud, setCanRetryCloud] = useState(false);

  useEffect(() => {
    setMode(getStorageMode());
    setCanRetryCloud(hasCloudCredentials());

    const unsubscribe = subscribeStorageMode(() => {
      setMode(getStorageMode());
    });
    return unsubscribe;
  }, []);

  const handleRetryCloud = () => {
    const next = retryCloudMode();
    setMode(next);
  };

  return (
    <footer className="mt-auto border-t border-civic-border bg-civic-surface transition-colors duration-200 dark:border-slate-800 dark:bg-[#11151d] print:hidden">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-civic-ink dark:text-slate-100">
              <Shield className="h-4 w-4 text-civic-teal dark:text-teal-400" aria-hidden="true" />
              <span>CivicLens — Privacy-First Civic Awareness MVP</span>
            </div>
            <p className="max-w-2xl text-xs leading-relaxed text-civic-subtle dark:text-slate-400">
              CBSE Class 9 Science Exhibition 2026–27 · Theme:{' '}
              <span className="font-medium text-civic-muted dark:text-slate-300">
                STEM for Science, Technology, and Innovation for a Sustainable and
                Viksit Bharat
              </span>
              . Aligned with citizen-centric <strong className="font-medium text-civic-muted dark:text-slate-200">Viksit Bharat 2047</strong>{' '}
              transparency goals — zero personal accounts, EXIF-stripped evidence,
              generalized public locations, and mandatory human verification.
            </p>
          </div>

          <div className="flex flex-col items-start gap-2.5 sm:flex-row sm:items-center md:flex-col md:items-end lg:flex-row lg:items-center">
            {mode === null ? (
              <span className="inline-flex items-center gap-2 rounded-full border border-civic-border bg-slate-50 px-3 py-1 text-xs font-medium text-civic-subtle dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300">
                <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-slate-500" aria-hidden="true" />
                Checking sync mode…
              </span>
            ) : mode === 'CLOUD_SUPABASE' ? (
              <span
                className="inline-flex items-center gap-2 rounded-full border border-civic-teal-border bg-civic-teal-bg px-3 py-1 text-xs font-semibold text-civic-teal dark:border-teal-500/40 dark:bg-teal-950/60 dark:text-teal-300"
                title="Connected to Supabase cloud database and storage"
              >
                <span className="h-2 w-2 rounded-full bg-civic-teal dark:bg-teal-400" aria-hidden="true" />
                <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Cloud Sync Active</span>
              </span>
            ) : (
              <div className="flex items-center gap-2">
                <span
                  className="inline-flex items-center gap-2 rounded-full border border-civic-amber-border bg-civic-amber-bg px-3 py-1 text-xs font-semibold text-civic-amber dark:border-amber-500/40 dark:bg-amber-950/60 dark:text-amber-300"
                  title="Running offline-safe exhibition store in browser localStorage"
                >
                  <span className="h-2 w-2 rounded-full bg-civic-amber dark:bg-amber-400" aria-hidden="true" />
                  <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Local Safe Mode</span>
                </span>
                {canRetryCloud && (
                  <button
                    type="button"
                    onClick={handleRetryCloud}
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-civic-border bg-civic-surface px-2.5 py-1 text-xs font-medium text-civic-muted transition-colors hover:bg-slate-50 hover:text-civic-ink dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden="true" />
                    <span>Retry Cloud</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-civic-border pt-4 text-xs text-civic-subtle dark:border-slate-800 dark:text-slate-400">
          <p>
            Vector maps ©{' '}
            <a
              href="https://openfreemap.org"
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-slate-300 underline-offset-2 hover:text-civic-ink dark:decoration-slate-600 dark:hover:text-slate-200"
            >
              OpenFreeMap
            </a>{' '}
            &amp;{' '}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-slate-300 underline-offset-2 hover:text-civic-ink dark:decoration-slate-600 dark:hover:text-slate-200"
            >
              OpenStreetMap
            </a>{' '}
            contributors. Exhibition demo illustrations are offline-safe placeholders.
          </p>
          <div className="flex items-center gap-4">
            <Link href="/explore" className="hover:text-civic-ink dark:hover:text-slate-200">
              Explore
            </Link>
            <Link href="/report" className="hover:text-civic-ink dark:hover:text-slate-200">
              Report
            </Link>
            <Link href="/track" className="hover:text-civic-ink dark:hover:text-slate-200">
              Track
            </Link>
            <Link href="/about" className="hover:text-civic-ink dark:hover:text-slate-200">
              Privacy
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
