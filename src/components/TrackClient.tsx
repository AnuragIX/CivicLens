'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  Clock,
  EyeOff,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { CivicButton } from '@/components/CivicButton';
import { formatTimestamp, getProgressBadgeClasses } from '@/lib/format';
import { getReportByTrackingId } from '@/lib/store';
import type { TrackingReportSummary } from '@/lib/types';

const SAMPLE_IDS = [
  { id: 'CL-2026-RN01', label: 'Approved' },
  { id: 'CL-2026-RN06', label: 'Pending' },
  { id: 'CL-2026-RN08', label: 'Rejected' },
] as const;

export function TrackClient() {
  const searchParams = useSearchParams();
  const initialIdParam = searchParams.get('id')?.trim().toUpperCase() ?? '';

  const [query, setQuery] = useState(initialIdParam);
  const [loading, setLoading] = useState(false);
  const [searchedId, setSearchedId] = useState('');
  const [result, setResult] = useState<TrackingReportSummary | null>(null);

  const runLookup = useCallback(async (rawId: string) => {
    const cleaned = rawId.trim().toUpperCase();
    if (!cleaned) return;
    setQuery(cleaned);
    setSearchedId(cleaned);
    setLoading(true);
    try {
      const found = await getReportByTrackingId(cleaned);
      setResult(found);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialIdParam) {
      void runLookup(initialIdParam);
    }
  }, [initialIdParam, runLookup]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void runLookup(query);
  };

  const step3Title = !result
    ? 'Human Moderator Decision'
    : result.status === 'APPROVED'
      ? 'Approved & Published'
      : result.status === 'REJECTED'
        ? 'Rejected & Evidence Purged'
        : 'Awaiting Review';

  return (
    <div className="mx-auto max-w-3xl px-3.5 py-5 sm:px-6 sm:py-12">
      <div className="space-y-2">
        <span className="civic-neu-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-teal-800 dark:text-teal-300">
          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Anonymous Tracking · Zero Sign-In</span>
        </span>
        <h1 className="text-2xl font-bold tracking-tight text-civic-ink dark:text-slate-100 sm:text-3xl">
          Track Report Status
        </h1>
        <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          Enter your Tracking ID to check verification progress. To protect
          privacy, uploaded photos and coordinates are never shown for pending or
          rejected submissions.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="civic-neu-card mt-6 flex flex-col gap-3 p-4 sm:flex-row sm:p-5"
      >
        <label htmlFor="tracking-id-input" className="sr-only">
          Tracking ID
        </label>
        <input
          id="tracking-id-input"
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value.toUpperCase())}
          placeholder="e.g. CL-2026-RN01"
          className="civic-neu-inset min-h-[44px] flex-1 border-0 px-4 font-mono text-sm uppercase tracking-wider text-civic-ink placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-civic-navy/25 dark:text-slate-100 dark:placeholder:text-slate-400"
        />
        <CivicButton
          type="submit"
          variant="navy"
          size="md"
          icon={Search}
          loading={loading}
          className="w-full sm:w-auto"
        >
          {loading ? 'Checking…' : 'Track Report'}
        </CivicButton>
      </form>

      <div className="mt-4 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
        <span className="block font-semibold">Try Exhibition Sample IDs:</span>
        <div className="civic-thin-scroll flex flex-nowrap items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible">
          {SAMPLE_IDS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => void runLookup(sample.id)}
              className="civic-neu-pill inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1 font-medium text-civic-navy transition-colors hover:bg-slate-300/60 dark:text-sky-300 dark:hover:bg-slate-700/70"
            >
              <span className="font-mono font-semibold">{sample.id}</span>
              <span className="text-[11px] text-slate-600 dark:text-slate-400">({sample.label})</span>
            </button>
          ))}
        </div>
      </div>

      {searchedId && !loading && !result && (
        <div className="civic-neu-card mt-6 space-y-3 p-4 text-center sm:mt-8 sm:p-6">
          <p className="text-sm font-semibold text-civic-ink dark:text-slate-100">
            No submission matched <span className="font-mono">{searchedId}</span>.
          </p>
          <p className="text-xs text-slate-700 dark:text-slate-300">
            Check the Tracking ID format (CL-2026-XXXX) or tap one of the
            exhibition sample IDs above.
          </p>
          <div className="pt-1 flex justify-center">
            <CivicButton href="/report" variant="emerald" size="sm" icon={Plus}>
              Report a New Issue
            </CivicButton>
          </div>
        </div>
      )}

      {result && (
        <div className="mt-8 space-y-6">
          {/* 3-Step Visual Status Stepper Card */}
          <section className="civic-neu-card p-4 sm:p-6">
            <h2 className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-300">
              Verification Progress
            </h2>
            <ol className="grid gap-3 sm:grid-cols-3">
              {/* Step 1 */}
              <li className="civic-neu-inset flex items-start gap-2.5 p-3 sm:flex-col sm:gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-civic-teal-border bg-civic-teal-bg text-teal-800 dark:border-teal-500/40 dark:bg-teal-950/70 dark:text-teal-300">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-bold text-civic-ink dark:text-slate-100">
                    1. Submitted &amp; EXIF Stripped
                  </p>
                  <p className="text-[11px] text-slate-700 dark:text-slate-400">
                    Metadata removed before storage
                  </p>
                </div>
              </li>

              {/* Step 2 */}
              <li className="civic-neu-inset flex items-start gap-2.5 p-3 sm:flex-col sm:gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-civic-teal-border bg-civic-teal-bg text-teal-800 dark:border-teal-500/40 dark:bg-teal-950/70 dark:text-teal-300">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-bold text-civic-ink dark:text-slate-100">
                    2. AI Pre-Screening Complete
                  </p>
                  <p className="text-[11px] text-slate-700 dark:text-slate-400">
                    Advisory check assists moderators
                  </p>
                </div>
              </li>

              {/* Step 3 */}
              <li className="civic-neu-inset flex items-start gap-2.5 p-3 sm:flex-col sm:gap-2">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border ${
                    result.status === 'APPROVED'
                      ? 'border-civic-teal-border bg-civic-teal-bg text-teal-800 dark:border-teal-500/40 dark:bg-teal-950/70 dark:text-teal-300'
                      : result.status === 'REJECTED'
                        ? 'border-civic-crimson-border bg-civic-crimson-bg text-civic-crimson dark:border-red-500/40 dark:bg-red-950/70 dark:text-red-300'
                        : 'border-civic-amber-border bg-civic-amber-bg text-civic-amber dark:border-amber-500/40 dark:bg-amber-950/70 dark:text-amber-300'
                  }`}
                >
                  {result.status === 'APPROVED' ? (
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  ) : result.status === 'REJECTED' ? (
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Clock className="h-4 w-4" aria-hidden="true" />
                  )}
                </span>
                <div>
                  <p className="text-xs font-bold text-civic-ink dark:text-slate-100">
                    3. {step3Title}
                  </p>
                  <p className="text-[11px] text-slate-700 dark:text-slate-400">
                    {result.status === 'APPROVED'
                      ? 'Visible on public awareness map'
                      : result.status === 'REJECTED'
                        ? 'Evidence permanently deleted'
                        : 'Queued for human verification'}
                  </p>
                </div>
              </li>
            </ol>
          </section>

          {/* Report Summary / Purge Confirmation Card */}
          <section className="civic-neu-card space-y-5 p-4 sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <span className="font-mono text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-400">
                  {result.tracking_id}
                </span>
                <h2 className="mt-1 text-lg font-bold text-civic-ink dark:text-slate-100 sm:text-xl">
                  {result.status === 'APPROVED'
                    ? result.title
                    : `${result.category} report`}
                </h2>
                <p className="mt-0.5 text-xs text-slate-700 dark:text-slate-300">
                  {result.category} · {result.locality}
                </p>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                  result.status === 'APPROVED'
                    ? 'border-civic-teal-border bg-civic-teal-bg text-teal-800 dark:border-teal-500/40 dark:bg-teal-950/70 dark:text-teal-300'
                    : result.status === 'REJECTED'
                      ? 'border-civic-crimson-border bg-civic-crimson-bg text-civic-crimson dark:border-red-500/40 dark:bg-red-950/70 dark:text-red-300'
                      : 'border-civic-amber-border bg-civic-amber-bg text-amber-800 dark:border-amber-500/40 dark:bg-amber-950/70 dark:text-amber-300'
                }`}
              >
                {result.status === 'APPROVED' ? (
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                ) : result.status === 'REJECTED' ? (
                  <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{result.status.replaceAll('_', ' ')}</span>
              </span>
            </div>

            {result.status === 'REJECTED' && (
              <div className="flex items-start gap-3 rounded-2xl border border-civic-crimson-border bg-civic-crimson-bg p-4 text-xs text-civic-crimson dark:border-red-500/40 dark:bg-red-950/50 dark:text-red-300">
                <Trash2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="font-bold">
                    Uploaded photographic evidence has been permanently purged per
                    CivicLens Privacy Policy.
                  </p>
                  {result.rejection_reason && (
                    <p className="opacity-90">
                      <strong className="font-semibold">Reason:</strong>{' '}
                      {result.rejection_reason}
                    </p>
                  )}
                </div>
              </div>
            )}

            {result.status === 'PENDING_VERIFICATION' && (
              <div className="rounded-2xl border border-civic-amber-border bg-civic-amber-bg p-4 text-xs leading-relaxed text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/50 dark:text-amber-200">
                <strong className="font-semibold">Private Review Active:</strong>{' '}
                This report has not been published yet. Its photo and exact
                coordinates are withheld until a human moderator approves it.
              </div>
            )}

            {result.status === 'APPROVED' && (
              <div className="civic-neu-inset flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="space-y-1">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getProgressBadgeClasses(result.public_progress)}`}
                  >
                    {result.public_progress}
                  </span>
                  <p className="text-xs font-medium text-teal-800 dark:text-teal-300">
                    Approved and visible publicly with generalized ~200m coordinates.
                  </p>
                </div>
                <CivicButton
                  href={`/issue/${encodeURIComponent(result.tracking_id)}`}
                  variant="teal"
                  size="sm"
                  icon={ArrowUpRight}
                  iconRotate
                  className="w-full sm:w-auto"
                >
                  View Public Verified Listing
                </CivicButton>
              </div>
            )}

            <div className="border-t border-slate-400/30 pt-4 dark:border-slate-600/40">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-300">
                Status History
              </h3>
              <ol className="mt-3 space-y-2">
                {result.timeline.map((entry, idx) => (
                  <li
                    key={`${entry.timestamp}-${idx}`}
                    className="civic-neu-inset flex flex-col gap-0.5 px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
                  >
                    <span className="font-semibold text-civic-ink dark:text-slate-100">
                      {entry.action}{' '}
                      <span className="font-normal text-slate-600 dark:text-slate-400">
                        ({entry.actor})
                      </span>
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-400">
                      {formatTimestamp(entry.timestamp)}
                    </span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="flex flex-col border-t border-slate-400/30 pt-4 dark:border-slate-600/40 sm:flex-row sm:justify-end">
              <CivicButton
                href="/report"
                variant="emerald"
                size="sm"
                icon={Plus}
                className="w-full sm:w-auto"
              >
                Report a New Issue
              </CivicButton>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
