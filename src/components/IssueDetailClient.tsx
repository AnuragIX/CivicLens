'use client';

import dynamic from 'next/dynamic';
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
import { CivicButton } from '@/components/CivicButton';
import {
  formatLocationLabel,
  formatReportDate,
  formatTimestamp,
  getCategoryAccent,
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
      <div className="civic-map-grid flex h-64 items-center justify-center rounded-xl border border-civic-border text-xs font-medium text-civic-subtle dark:border-slate-700 dark:text-slate-400 sm:h-72">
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

function safeDecodeTrackingId(raw: string): string {
  try {
    return decodeURIComponent(raw).trim().toUpperCase();
  } catch {
    return raw.trim().toUpperCase();
  }
}

export function IssueDetailClient({ trackingId }: { trackingId: string }) {
  const normalizedId = safeDecodeTrackingId(trackingId);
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
      <div className="mx-auto max-w-5xl px-3.5 py-5 sm:px-6 sm:py-10">
        <div className="civic-neu-card h-96 animate-pulse" />
      </div>
    );
  }

  // Strictly block any photo, description, title, locality, or coordinates for non-approved IDs
  if (state.kind === 'restricted') {
    const isPending = state.status === 'PENDING_VERIFICATION';
    const isRejected = state.status === 'REJECTED';

    return (
      <div className="mx-auto max-w-2xl px-3.5 py-5 sm:px-6 sm:py-16">
        <CivicButton
          href="/explore"
          variant="slate"
          size="sm"
          icon={ArrowLeft}
          className="w-full sm:w-auto"
        >
          Back to Explore
        </CivicButton>

        <section className="civic-neu-card mt-5 p-4 text-center sm:mt-6 sm:p-10">
          <div
            className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full border ${
              isPending
                ? 'border-civic-amber-border bg-civic-amber-bg text-civic-amber'
                : isRejected
                  ? 'border-civic-crimson-border bg-civic-crimson-bg text-civic-crimson'
                  : 'border-slate-300 bg-slate-200 text-civic-muted'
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

          <h1 className="mt-4 text-xl font-bold text-civic-ink dark:text-slate-100 sm:text-2xl">
            {isPending
              ? 'This report is awaiting human verification'
              : isRejected
                ? 'This report is not publicly listed'
                : 'No verified public report found'}
          </h1>

          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            Only human-verified civic reports are published on public detail
            pages. To protect reporter privacy, no unapproved photographs,
            descriptions, or location coordinates are displayed here.
          </p>

          <p className="civic-neu-pill mx-auto mt-4 inline-flex rounded-full px-3.5 py-1 font-mono text-xs font-semibold text-civic-navy dark:text-sky-300">
            Reference ID: {normalizedId}
          </p>

          <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-center sm:gap-3">
            <CivicButton
              href={`/track?id=${encodeURIComponent(normalizedId)}`}
              variant="teal"
              size="md"
              icon={Search}
              className="w-full sm:w-auto"
            >
              Track Submission
            </CivicButton>
            <CivicButton
              href="/explore"
              variant="slate"
              size="md"
              icon={ArrowLeft}
              className="w-full sm:w-auto"
            >
              Back to Explore
            </CivicButton>
          </div>
        </section>
      </div>
    );
  }

  const { report, summary } = state;
  const categoryAccent = getCategoryAccent(report.category);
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
      detail: 'Anonymous upload with GPS & device tags removed locally.',
      time: submittedAt,
      dotClass: 'bg-[#1E3A5F] dark:bg-blue-600',
    },
    {
      label: 'AI Pre-Screened (Advisory)',
      detail: 'Automated quality check queued for human review.',
      time: screenedAt,
      dotClass: 'bg-teal-600',
    },
    {
      label: 'Human Verified & Published',
      detail: 'Moderator approved with generalized ~200m public zone.',
      time: approvedAt,
      dotClass: 'bg-emerald-600',
    },
  ] as const;

  return (
    <div className="mx-auto max-w-5xl px-3.5 py-5 sm:px-6 sm:py-10">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <CivicButton
          href="/explore"
          variant="slate"
          size="sm"
          icon={ArrowLeft}
          className="w-full sm:w-auto"
        >
          Back to Explore
        </CivicButton>

        <CivicButton
          variant="slate"
          size="sm"
          icon={copied ? Check : Copy}
          filled={copied}
          onClick={() => void handleCopyLink()}
          className="w-full sm:w-auto"
        >
          {copied ? 'Copied!' : 'Copy Share Link'}
        </CivicButton>
      </div>

      <article className="civic-neu-card mt-6 overflow-hidden">
        {/* Full approved photograph */}
        <div className="p-3 sm:p-4">
          <div className="relative w-full overflow-hidden rounded-[22px] bg-slate-200 shadow-inner dark:bg-slate-800">
            {report.image_data ? (
              <img
                src={report.image_data}
                alt={report.title}
                className="max-h-[460px] w-full object-cover"
              />
            ) : (
              <div className="flex h-64 items-center justify-center text-sm text-slate-600 dark:text-slate-400">
                No public photograph attached
              </div>
            )}

            <div className="absolute bottom-3 left-3 right-3 inline-flex max-w-fit items-center gap-1.5 rounded-full border border-emerald-300/70 bg-emerald-600/95 px-3 py-1 text-[11px] font-semibold text-white shadow-md backdrop-blur-sm sm:text-xs">
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>EXIF Stripped &amp; Human Verified</span>
            </div>
          </div>
        </div>

        <div className="px-4 pb-5 pt-2 sm:px-8 sm:pb-8">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${categoryAccent.badgeClasses}`}
            >
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${categoryAccent.dotClass}`}
                aria-hidden="true"
              />
              <span>{report.category}</span>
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
            <span className="w-full font-mono text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-300 sm:ml-auto sm:w-auto">
              {report.tracking_id}
            </span>
          </div>

          <h1 className="mt-4 text-2xl font-bold tracking-tight text-civic-ink dark:text-slate-100 sm:text-3xl">
            {report.title}
          </h1>

          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-700 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <MapPin className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <span>
                {formatLocationLabel(report.locality, report.city, report.state)}
              </span>
            </span>
            <span className="text-xs text-slate-600 dark:text-slate-400">
              Reported {formatReportDate(report.created_at)}
            </span>
          </div>

          <p className="mt-5 text-sm leading-relaxed text-civic-ink dark:text-slate-200 sm:text-base">
            {report.description}
          </p>

          {/* Community confirmation recessed card */}
          <div className="civic-neu-inset mt-6 flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5">
            <div className="space-y-0.5">
              <p className="text-sm font-bold text-civic-ink dark:text-slate-100">
                Are you also affected by this issue?
              </p>
              <p className="text-xs text-slate-700 dark:text-slate-300">
                Anonymous session confirmation helps highlight shared neighborhood
                impact without spam or sign-ups.
              </p>
            </div>

            <CivicButton
              variant={isConfirmed ? 'emerald' : 'teal'}
              size="lg"
              icon={isConfirmed ? Check : ThumbsUp}
              disabled={isConfirmed}
              loading={confirming}
              filled
              onClick={() => void handleConfirm()}
              aria-pressed={isConfirmed}
              className="w-full sm:w-auto"
            >
              <span>
                {isConfirmed ? 'Confirmed' : 'I Also Face This Issue'}
              </span>
              <span className="rounded-full bg-white/25 px-2 py-0.5 font-mono text-xs tabular-nums text-white">
                {report.upvotes}
              </span>
            </CivicButton>
          </div>

          {/* Mini generalized map + public verification timeline (recessed wells) */}
          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <div className="civic-neu-inset p-4">
              <h2 className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-300">
                Generalized Public Zone
              </h2>
              <IssueMiniMap
                publicLat={report.public_lat}
                publicLng={report.public_lng}
                locality={formatLocationLabel(report.locality, report.city, report.state)}
                severity={report.severity}
              />
            </div>

            <div className="civic-neu-inset flex flex-col justify-between p-4">
              <div>
                <h2 className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-300">
                  Public Verification Timeline
                </h2>
                <ol className="space-y-3">
                  {publicSteps.map((step, index) => (
                    <li key={step.label} className="flex items-start gap-3">
                      <span
                        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-bold text-white shadow-sm ${step.dotClass}`}
                      >
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-civic-ink dark:text-slate-100">
                          {step.label}
                        </p>
                        <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                          {step.detail}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-400">
                          {formatTimestamp(step.time)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="mt-4 flex items-start gap-2 rounded-2xl border border-slate-300/70 bg-white/55 p-3 text-xs text-slate-700 dark:border-slate-700/70 dark:bg-slate-800/70 dark:text-slate-300">
                <EyeOff className="mt-0.5 h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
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
