'use client';

import Link from 'next/link';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Crosshair,
  MapPin,
  ShieldCheck,
  ThumbsUp,
} from 'lucide-react';
import { CivicButton } from '@/components/CivicButton';
import {
  formatLocationLabel,
  formatRelativeDate,
  formatReportDate,
  getCategoryAccent,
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
  onHoverChange?: (trackingId: string | null) => void;
  onLocateOnMap?: (trackingId: string) => void;
  isMapFocused?: boolean;
}

export function IssueCard({
  report,
  isConfirmed,
  isConfirming,
  onConfirm,
  compact = false,
  onHoverChange,
  onLocateOnMap,
  isMapFocused = false,
}: IssueCardProps) {
  if (report.status !== 'APPROVED') {
    return null;
  }

  const issueHref = `/issue/${encodeURIComponent(report.tracking_id)}`;
  const categoryAccent = getCategoryAccent(report.category);

  return (
    <article
      onMouseEnter={() => onHoverChange?.(report.tracking_id)}
      onMouseLeave={() => onHoverChange?.(null)}
      onFocus={() => onHoverChange?.(report.tracking_id)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          onHoverChange?.(null);
        }
      }}
      className={`civic-neu-card-interactive group/card flex flex-col justify-between p-4 sm:p-5 ${
        isMapFocused ? 'ring-2 ring-teal-500/60' : ''
      }`}
    >
      <div>
        <Link
          href={issueHref}
          className={`relative block w-full overflow-hidden rounded-[20px] bg-slate-200 shadow-inner dark:bg-slate-800 ${
            compact ? 'h-44' : 'aspect-[16/10]'
          }`}
        >
          {report.image_data ? (
            <img
              src={report.image_data}
              alt={report.title}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-300 group-hover/card:scale-[1.03]"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-xs font-medium text-slate-600 dark:text-slate-400">
              No public photograph attached
            </div>
          )}

          <div className="absolute left-2.5 right-2.5 top-2.5 flex flex-wrap items-center justify-between gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full border border-civic-teal-border bg-civic-teal-bg/95 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800 shadow-sm dark:border-teal-500/40 dark:bg-teal-950/90 dark:text-teal-300">
              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
              <span>Human Verified</span>
            </span>
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold shadow-sm ${getSeverityBadgeClasses(report.severity)}`}
            >
              {report.severity}
            </span>
          </div>
        </Link>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-semibold ${categoryAccent.badgeClasses}`}
          >
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${categoryAccent.dotClass}`}
              aria-hidden="true"
            />
            <span>{report.category}</span>
          </span>
          <span
            className="font-mono font-medium tabular-nums text-slate-700 dark:text-slate-300"
            title={formatReportDate(report.created_at)}
          >
            {formatRelativeDate(report.created_at)}
          </span>
        </div>

        <Link href={issueHref} className="mt-2 block">
          <h3 className="line-clamp-2 text-base font-bold leading-snug text-civic-ink transition-colors group-hover/card:text-civic-navy dark:text-slate-100 dark:group-hover/card:text-teal-300">
            {report.title}
          </h3>
        </Link>

        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
          {report.description}
        </p>

        <div className="mt-2.5 flex items-center justify-between gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
          <div className="flex min-w-0 items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <span className="truncate">
              {formatLocationLabel(report.locality, report.city, report.state)}
            </span>
          </div>
          {onLocateOnMap && (
            <button
              type="button"
              onClick={() => onLocateOnMap(report.tracking_id)}
              title="Fly to this issue on the map"
              aria-label={`Locate ${report.title} on map`}
              className="civic-neu-pill inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold text-civic-navy transition-colors hover:bg-teal-600 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 dark:text-teal-300 dark:hover:bg-teal-600 dark:hover:text-white"
            >
              <Crosshair className="h-3 w-3" aria-hidden="true" />
              <span>Locate</span>
            </button>
          )}
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getProgressBadgeClasses(report.public_progress)}`}
          >
            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
            <span>{report.public_progress}</span>
          </span>
        </div>
      </div>

      <div className="mt-3.5 flex flex-col gap-2.5 border-t border-slate-400/30 pt-3 dark:border-slate-600/40 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
        <CivicButton
          variant="teal"
          size="sm"
          icon={isConfirmed ? Check : ThumbsUp}
          disabled={isConfirmed}
          loading={isConfirming}
          filled={isConfirmed}
          onClick={() => onConfirm(report.id)}
          aria-pressed={isConfirmed}
          className="w-full sm:w-auto"
        >
          <span>{isConfirmed ? 'Confirmed' : 'Also Affected'}</span>
          <span
            className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
              isConfirmed
                ? 'bg-white/25 text-white'
                : 'bg-slate-900/10 text-slate-900 group-hover:bg-white/25 group-hover:text-white dark:bg-white/15 dark:text-slate-100'
            }`}
          >
            {report.upvotes}
          </span>
        </CivicButton>

        <CivicButton
          href={issueHref}
          variant="teal"
          size="sm"
          icon={ArrowUpRight}
          iconRotate
          className="w-full sm:w-auto"
        >
          <span>Inspect Report</span>
        </CivicButton>
      </div>
    </article>
  );
}
