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
    <footer className="mt-auto border-t border-civic-border bg-civic-surface pb-24 md:pb-0 print:hidden print:pb-0">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-civic-ink">
              <Shield className="h-4 w-4 text-civic-teal" aria-hidden="true" />
              <span>CivicLens — Privacy-First Civic Awareness MVP</span>
            </div>
            <p className="max-w-2xl text-xs leading-relaxed text-civic-subtle">
              CBSE Class 9 Science Exhibition 2026–27 · Theme:{' '}
              <span className="font-medium text-civic-muted">
                STEM for Science, Technology, and Innovation for a Sustainable and
                Viksit Bharat
              </span>
              . Aligned with citizen-centric <strong className="font-medium text-civic-muted">Viksit Bharat 2047</strong>{' '}
              transparency goals — zero personal accounts, EXIF-stripped evidence,
              generalized public locations, and mandatory human verification.
            </p>
          </div>

          <div className="flex flex-col items-start gap-2.5 sm:flex-row sm:items-center md:flex-col md:items-end lg:flex-row lg:items-center">
            {mode === null ? (
              <span className="inline-flex items-center gap-2 rounded-full border border-civic-border bg-slate-50 px-3 py-1 text-xs font-medium text-civic-subtle">
                <span className="h-2 w-2 rounded-full bg-slate-300" aria-hidden="true" />
                Checking sync mode…
              </span>
            ) : mode === 'CLOUD_SUPABASE' ? (
              <span
                className="inline-flex items-center gap-2 rounded-full border border-civic-teal-border bg-civic-teal-bg px-3 py-1 text-xs font-semibold text-civic-teal"
                title="Connected to Supabase cloud database and storage"
              >
                <span className="h-2 w-2 rounded-full bg-civic-teal" aria-hidden="true" />
                <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Cloud Sync Active</span>
              </span>
            ) : (
              <div className="flex items-center gap-2">
                <span
                  className="inline-flex items-center gap-2 rounded-full border border-civic-amber-border bg-civic-amber-bg px-3 py-1 text-xs font-semibold text-civic-amber"
                  title="Running offline-safe exhibition store in browser localStorage"
                >
                  <span className="h-2 w-2 rounded-full bg-civic-amber" aria-hidden="true" />
                  <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Local Safe Mode</span>
                </span>
                {canRetryCloud && (
                  <button
                    type="button"
                    onClick={handleRetryCloud}
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-civic-border bg-civic-surface px-2.5 py-1 text-xs font-medium text-civic-muted transition-colors hover:bg-slate-50 hover:text-civic-ink"
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden="true" />
                    <span>Retry Cloud</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-civic-border pt-4 text-xs text-civic-subtle">
          <p>
            Public map data ©{' '}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
              className="underline decoration-slate-300 underline-offset-2 hover:text-civic-ink"
            >
              OpenStreetMap
            </a>{' '}
            contributors. Exhibition demo illustrations are offline-safe placeholders.
          </p>
          <div className="flex items-center gap-4">
            <Link href="/" className="hover:text-civic-ink">
              Explore
            </Link>
            <Link href="/report" className="hover:text-civic-ink">
              Report
            </Link>
            <Link href="/track" className="hover:text-civic-ink">
              Track
            </Link>
            <Link href="/about" className="hover:text-civic-ink">
              Privacy
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
