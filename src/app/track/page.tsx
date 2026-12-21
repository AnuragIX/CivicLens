'use client';

import { useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Clock,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { getReportByTrackingId } from '@/lib/store';
import type { TrackingReportSummary } from '@/lib/types';

const SAMPLE_IDS = ['CL-2026-RN01', 'CL-2026-RN06', 'CL-2026-RN08'] as const;

export default function TrackPage() {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [result, setResult] = useState<TrackingReportSummary | null>(null);

  const runLookup = async (rawId: string) => {
    const cleaned = rawId.trim().toUpperCase();
    if (!cleaned) return;
    setQuery(cleaned);
    setLoading(true);
    setSearched(true);
    try {
      const found = await getReportByTrackingId(cleaned);
      setResult(found);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void runLookup(query);
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="text-2xl font-bold tracking-tight text-civic-ink sm:text-3xl">
        Track Report Status
      </h1>
      <p className="mt-2 text-sm text-civic-muted">
        Enter your anonymous Tracking ID to view verification status. Exact
        coordinates and unapproved photographs are never exposed on this screen.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-3 sm:flex-row">
        <label htmlFor="tracking-id-input" className="sr-only">
          Tracking ID
        </label>
        <input
          id="tracking-id-input"
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value.toUpperCase())}
          placeholder="e.g. CL-2026-RN01"
          className="min-h-[44px] flex-1 rounded-lg border border-civic-border bg-civic-surface px-4 font-mono text-sm uppercase tracking-wider text-civic-ink placeholder:normal-case placeholder:tracking-normal placeholder:text-civic-subtle focus:border-civic-navy focus:outline-none focus:ring-2 focus:ring-civic-navy/20"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-civic-navy px-5 text-sm font-semibold text-white transition-colors hover:bg-civic-navy-hover disabled:opacity-60"
        >
          <Search className="h-4 w-4" aria-hidden="true" />
          <span>{loading ? 'Checking…' : 'Check Status'}</span>
        </button>
      </form>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-civic-subtle">
        <span>Try demo IDs:</span>
        {SAMPLE_IDS.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => void runLookup(id)}
            className="rounded-md border border-civic-border bg-civic-surface px-2 py-1 font-mono font-medium text-civic-navy hover:bg-slate-50"
          >
            {id}
          </button>
        ))}
      </div>

      {searched && !loading && !result && (
        <div className="mt-8 rounded-xl border border-civic-border bg-civic-surface p-6 text-center">
          <p className="text-sm font-medium text-civic-ink">
            No record matched <span className="font-mono">{query}</span>.
          </p>
          <p className="mt-1 text-xs text-civic-subtle">
            Double-check the format (e.g., CL-2026-RN01) or try one of the demo IDs above.
          </p>
        </div>
      )}

      {result && (
        <div className="mt-8 rounded-xl border border-civic-border bg-civic-surface p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="font-mono text-xs font-semibold text-civic-subtle">
                {result.tracking_id}
              </span>
              <h2 className="mt-1 text-lg font-bold text-civic-ink">
                {result.title}
              </h2>
              <p className="text-xs text-civic-muted">
                {result.category} · {result.locality}
              </p>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                result.status === 'APPROVED'
                  ? 'border-civic-teal-border bg-civic-teal-bg text-civic-teal'
                  : result.status === 'REJECTED'
                    ? 'border-civic-crimson-border bg-civic-crimson-bg text-civic-crimson'
                    : 'border-civic-amber-border bg-civic-amber-bg text-civic-amber'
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
            <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-civic-crimson-border bg-civic-crimson-bg p-3.5 text-xs text-civic-crimson">
              <Trash2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold">Evidence Permanently Purged</p>
                <p className="mt-0.5">{result.rejection_reason}</p>
              </div>
            </div>
          )}

          {result.status === 'PENDING_VERIFICATION' && (
            <div className="mt-4 rounded-lg border border-civic-amber-border bg-civic-amber-bg p-3.5 text-xs text-civic-amber">
              This report is held privately for human moderator review. Its photo
              will remain hidden until approved.
            </div>
          )}

          <div className="mt-5 border-t border-civic-border pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-civic-subtle">
              Audit Timeline
            </h3>
            <ol className="mt-3 space-y-2.5">
              {result.timeline.map((entry, idx) => (
                <li
                  key={`${entry.timestamp}-${idx}`}
                  className="flex flex-col gap-0.5 rounded-lg bg-civic-canvas px-3 py-2 text-xs sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="font-medium text-civic-ink">
                    {entry.action}{' '}
                    <span className="font-normal text-civic-subtle">
                      ({entry.actor})
                    </span>
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-civic-subtle">
                    {entry.timestamp.slice(0, 16).replace('T', ' ')} UTC
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </div>
  );
}
