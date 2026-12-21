'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  EyeOff,
  Lock,
  MapPin,
  Search,
  ShieldAlert,
  ShieldCheck,
  ThumbsUp,
} from 'lucide-react';
import {
  formatReportDate,
  formatTimestamp,
  getProgressBadgeClasses,
  getSeverityBadgeClasses,
} from '@/lib/format';
import {
  confirmIssue,
  getPublicApprovedReports,
  getReportByTrackingId,
  hasConfirmedIssueInSession,
} from '@/lib/store';
import type { PublicCivicReport, TrackingReportSummary } from '@/lib/types';

const IssueMiniMap = dynamic(
  () => import('@/components/IssueMiniMap').then((mod) => mod.IssueMiniMap),
  {
    ssr: false,
    loading: () => (
      <div className="civic-map-grid flex h-64 items-center justify-center rounded-xl border border-civic-border text-xs font-medium text-civic-subtle sm:h-72">
        Loading generalized neighborhood zone…
      </div>
    ),
  }
);

type DetailState =
  | { kind: 'loading' }
  | {
      kind: 'approved';
      report: PublicCivicReport;
      summary: TrackingReportSummary | null;
    }
  | { kind: 'restricted'; status: 'PENDING_VERIFICATION' | 'REJECTED' | 'NOT_FOUND' };

export function IssueDetailClient({ trackingId }: { trackingId: string }) {
  const normalizedId = decodeURIComponent(trackingId).trim().toUpperCase();
  const [state, setState] = useState<DetailState>({ kind: 'loading' });
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    setState({ kind: 'loading' });

    Promise.all([
      getPublicApprovedReports(),
      getReportByTrackingId(normalizedId),
    ])
      .then(([approvedList, summary]) => {
        if (!active) return;

        const match = approvedList.find(
          (item) =>
            item.tracking_id.toUpperCase() === normalizedId &&
            item.status === 'APPROVED'
        );

        if (match) {
          setIsConfirmed(hasConfirmedIssueInSession(match.id));
          setState({ kind: 'approved', report: match, summary });
          return;
        }

        if (summary?.status === 'PENDING_VERIFICATION') {
          setState({ kind: 'restricted', status: 'PENDING_VERIFICATION' });
        } else if (summary?.status === 'REJECTED') {
          setState({ kind: 'restricted', status: 'REJECTED' });
        } else {
          setState({ kind: 'restricted', status: 'NOT_FOUND' });
        }
      })
      .catch(() => {
        if (active) {
          setState({ kind: 'restricted', status: 'NOT_FOUND' });
        }
      });

    return () => {
      active = false;
    };
  }, [normalizedId]);

  const handleConfirm = async () => {
    if (state.kind !== 'approved') return;
    setConfirming(true);
    try {
      const result = await confirmIssue(state.report.id);
      if (result) {
        setState((prev) =>
          prev.kind === 'approved'
            ? {
                ...prev,
                report: { ...prev.report, upvotes: result.upvotes },
              }
            : prev
        );
        setIsConfirmed(true);
      }
    } finally {
      setConfirming(false);
    }
  };

  const handleCopyLink = async () => {
    if (typeof window === 'undefined') return;
    const shareUrl = window.location.href;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const input = document.createElement('input');
        input.value = shareUrl;
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  if (state.kind === 'loading') {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="h-96 animate-pulse rounded-xl border border-civic-border bg-civic-surface" />
      </div>
    );
  }

  // Strictly block any photo, description, title, locality, or coordinates for non-approved IDs
  if (state.kind === 'restricted') {
    const isPending = state.status === 'PENDING_VERIFICATION';
    const isRejected = state.status === 'REJECTED';

    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 sm:py-16">
        <Link
          href="/"
          className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-civic-muted hover:text-civic-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Explore</span>
        </Link>

        <section className="mt-4 rounded-xl border border-civic-border bg-civic-surface p-6 text-center sm:p-10">
          <div
            className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full border ${
              isPending
                ? 'border-civic-amber-border bg-civic-amber-bg text-civic-amber'
                : isRejected
                  ? 'border-civic-crimson-border bg-civic-crimson-bg text-civic-crimson'
                  : 'border-civic-border bg-slate-100 text-civic-muted'
            }`}
          >
            {isPending ? (
              <Clock className="h-6 w-6" aria-hidden="true" />
            ) : isRejected ? (
              <ShieldAlert className="h-6 w-6" aria-hidden="true" />
            ) : (
              <Lock className="h-6 w-6" aria-hidden="true" />
            )}
          </div>

          <h1 className="mt-4 text-xl font-bold text-civic-ink sm:text-2xl">
            {isPending
              ? 'This report is awaiting human verification'
              : isRejected
                ? 'This report is not publicly listed'
                : 'No verified public report found'}
          </h1>

          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-civic-muted">
            Only human-verified civic reports are published on public detail
            pages. To protect reporter privacy, no unapproved photographs,
            descriptions, or location coordinates are displayed here.
          </p>

          <p className="mt-3 font-mono text-xs font-semibold text-civic-subtle">
            Reference ID: {normalizedId}
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href={`/track?id=${encodeURIComponent(normalizedId)}`}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-civic-navy px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-civic-navy-hover"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span>Track Status Safely</span>
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center rounded-lg border border-civic-border bg-civic-surface px-5 py-2.5 text-sm font-medium text-civic-ink hover:bg-slate-50"
            >
              Back to Explore
            </Link>
          </div>
        </section>
      </div>
    );
  }

  const { report, summary } = state;
  const submittedAt =
    summary?.timeline.find((e) => e.actor === 'Citizen')?.timestamp ??
    report.created_at;
  const screenedAt =
    summary?.timeline.find((e) => e.actor === 'AI Screener')?.timestamp ??
    report.created_at;
  const approvedAt =
    summary?.timeline.find((e) => e.actor === 'Admin Moderator')?.timestamp ??
    report.updated_at;

  const publicSteps = [
    {
      label: 'Submitted & EXIF Stripped',
      detail: 'Submitted anonymously with device & GPS metadata removed locally.',
      time: submittedAt,
    },
    {
      label: 'AI Pre-Screened (Advisory)',
      detail: 'Automated quality check flagged the submission for moderator review.',
      time: screenedAt,
    },
    {
      label: 'Human Verified & Published',
      detail: 'Approved by a human moderator with generalized ~200m location.',
      time: approvedAt,
    },
  ] as const;

  return (
    <div className="mx-auto max-w-5xl px-4 py-5 sm:px-6 sm:py-10">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <Link
          href="/"
          className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-civic-muted hover:text-civic-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Explore</span>
        </Link>

        <button
          type="button"
          onClick={() => void handleCopyLink()}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-civic-border bg-civic-surface px-3.5 text-xs font-semibold text-civic-ink transition-colors hover:bg-slate-50 sm:w-auto"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-civic-teal" aria-hidden="true" />
              <span className="text-civic-teal">Copied!</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5 text-civic-muted" aria-hidden="true" />
              <span>Copy Share Link</span>
            </>
          )}
        </button>
      </div>

      <article className="mt-4 overflow-hidden border-y border-civic-border bg-civic-surface -mx-4 sm:mx-0 sm:rounded-xl sm:border">
        {/* Full approved photograph */}
        <div className="relative w-full border-b border-civic-border bg-slate-100">
          {report.image_data ? (
            <img
              src={report.image_data}
              alt={report.title}
              className="max-h-[460px] w-full object-cover"
            />
          ) : (
            <div className="flex h-64 items-center justify-center text-sm text-civic-subtle">
              No public photograph attached
            </div>
          )}

          <div className="absolute bottom-3 left-3 right-3 inline-flex max-w-fit items-center gap-1.5 rounded-full border border-civic-teal-border bg-civic-teal-bg/95 px-3 py-1 text-[11px] font-semibold text-civic-teal shadow-sm sm:text-xs">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>EXIF Metadata Stripped &amp; Human Verified</span>
          </div>
        </div>

        <div className="p-4 sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-civic-navy">
              {report.category}
            </span>
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getSeverityBadgeClasses(report.severity)}`}
            >
              {report.severity} Priority
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getProgressBadgeClasses(report.public_progress)}`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{report.public_progress}</span>
            </span>
            <span className="w-full font-mono text-xs font-semibold tabular-nums text-civic-subtle sm:ml-auto sm:w-auto">
              {report.tracking_id}
            </span>
          </div>

          <h1 className="mt-4 text-2xl font-bold tracking-tight text-civic-ink sm:text-3xl">
            {report.title}
          </h1>

          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-civic-muted">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4 shrink-0 text-civic-teal" aria-hidden="true" />
              <span>{report.locality}</span>
            </span>
            <span className="text-xs text-civic-subtle">
              Reported {formatReportDate(report.created_at)}
            </span>
          </div>

          <p className="mt-5 text-sm leading-relaxed text-civic-ink sm:text-base">
            {report.description}
          </p>

          {/* Community confirmation action */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-civic-border bg-civic-canvas p-4">
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-civic-ink">
                Are you also affected by this issue?
              </p>
              <p className="text-xs text-civic-subtle">
                Anonymous session confirmation helps highlight shared neighborhood
                impact without spam or sign-ups.
              </p>
            </div>

            <button
              type="button"
              disabled={isConfirmed || confirming}
              onClick={() => void handleConfirm()}
              aria-pressed={isConfirmed}
              className={`inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold transition-colors sm:min-h-[44px] sm:w-auto ${
                isConfirmed
                  ? 'cursor-default border border-civic-teal-border bg-civic-teal-bg text-civic-teal'
                  : 'bg-civic-navy text-white hover:bg-civic-navy-hover'
              }`}
            >
              <ThumbsUp className="h-4 w-4" aria-hidden="true" />
              <span>
                {isConfirmed
                  ? 'Confirmed as Also Affected'
                  : 'I Also Face This Issue'}
              </span>
              <span className="rounded bg-black/10 px-2 py-0.5 font-mono text-xs tabular-nums">
                {report.upvotes}
              </span>
            </button>
          </div>

          {/* Mini generalized map + public verification timeline */}
          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <div>
              <h2 className="mb-2.5 text-sm font-bold uppercase tracking-wide text-civic-subtle">
                Generalized Public Zone
              </h2>
              <IssueMiniMap
                publicLat={report.public_lat}
                publicLng={report.public_lng}
                locality={report.locality}
                severity={report.severity}
              />
            </div>

            <div>
              <h2 className="mb-2.5 text-sm font-bold uppercase tracking-wide text-civic-subtle">
                Public Verification Timeline
              </h2>
              <ol className="space-y-3 rounded-xl border border-civic-border bg-civic-canvas p-4">
                {publicSteps.map((step, index) => (
                  <li key={step.label} className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-civic-teal-border bg-civic-teal-bg font-mono text-[11px] font-bold text-civic-teal">
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-civic-ink">
                        {step.label}
                      </p>
                      <p className="text-xs leading-relaxed text-civic-muted">
                        {step.detail}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] tabular-nums text-civic-subtle">
                        {formatTimestamp(step.time)}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>

              <div className="mt-3 flex items-start gap-2 rounded-lg border border-civic-border bg-civic-surface p-3 text-xs text-civic-subtle">
                <EyeOff className="mt-0.5 h-4 w-4 shrink-0 text-civic-teal" aria-hidden="true" />
                <span>
                  Internal moderator notes, exact street-level coordinates, and
                  raw camera metadata are never stored or displayed publicly.
                </span>
              </div>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}
