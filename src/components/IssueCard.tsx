'use client';

import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  MapPin,
  ShieldCheck,
  ThumbsUp,
} from 'lucide-react';
import {
  formatRelativeDate,
  formatReportDate,
  getProgressBadgeClasses,
  getSeverityBadgeClasses,
} from '@/lib/format';
import type { PublicCivicReport } from '@/lib/types';

interface IssueCardProps {
  report: PublicCivicReport;
  isConfirmed: boolean;
  isConfirming: boolean;
  onConfirm: (id: string) => void;
  compact?: boolean;
}

export function IssueCard({
  report,
  isConfirmed,
  isConfirming,
  onConfirm,
  compact = false,
}: IssueCardProps) {
  if (report.status !== 'APPROVED') {
    return null;
  }

  const issueHref = `/issue/${encodeURIComponent(report.tracking_id)}`;

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-civic-border bg-civic-surface transition-colors hover:border-slate-300">
      <Link
        href={issueHref}
        className={`relative block w-full overflow-hidden border-b border-civic-border bg-slate-100 ${
          compact ? 'aspect-[16/9]' : 'aspect-[16/10]'
        }`}
      >
        {report.image_data ? (
          <img
            src={report.image_data}
            alt={report.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-civic-subtle">
            No public photograph attached
          </div>
        )}

        <div className="absolute left-3 right-3 top-3 flex flex-wrap items-center justify-between gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full border border-civic-teal-border bg-civic-teal-bg/95 px-2.5 py-0.5 text-[11px] font-semibold text-civic-teal">
            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
            <span>Human Verified</span>
          </span>
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getSeverityBadgeClasses(report.severity)}`}
          >
            {report.severity}
          </span>
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-[11px] font-medium">
          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-civic-navy">
            {report.category}
          </span>
          <span
            className="font-mono tabular-nums text-civic-subtle"
            title={formatReportDate(report.created_at)}
          >
            {formatRelativeDate(report.created_at)}
          </span>
        </div>

        <Link href={issueHref} className="mt-2.5 block">
          <h3 className="text-base font-semibold leading-snug text-civic-ink transition-colors group-hover:text-civic-navy">
            {report.title}
          </h3>
        </Link>

        {!compact && (
          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-civic-muted">
            {report.description}
          </p>
        )}

        <div className="mt-3 flex items-center gap-1.5 text-xs text-civic-subtle">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-civic-teal" aria-hidden="true" />
          <span className="truncate">{report.locality}</span>
        </div>

        <div className="mb-3 mt-2.5 flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getProgressBadgeClasses(report.public_progress)}`}
          >
            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
            <span>{report.public_progress}</span>
          </span>
        </div>

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-civic-border pt-3">
          <button
            type="button"
            disabled={isConfirmed || isConfirming}
            onClick={() => onConfirm(report.id)}
            aria-pressed={isConfirmed}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
              isConfirmed
                ? 'cursor-default border-civic-teal-border bg-civic-teal-bg text-civic-teal'
                : 'border-civic-border bg-civic-surface text-civic-ink hover:border-civic-navy hover:text-civic-navy'
            }`}
          >
            <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isConfirmed ? 'Confirmed' : 'Also Affected'}</span>
            <span className="rounded bg-black/5 px-1.5 py-0.5 font-mono text-[11px] tabular-nums">
              {report.upvotes}
            </span>
          </button>

          <Link
            href={issueHref}
            className="inline-flex min-h-[44px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-civic-navy transition-colors hover:bg-slate-50"
          >
            <span>Details</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}
