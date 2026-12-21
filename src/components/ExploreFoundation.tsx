'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  EyeOff,
  MapPin,
  PlusCircle,
  Search,
  ShieldCheck,
  ThumbsUp,
} from 'lucide-react';
import {
  confirmIssue,
  getPublicApprovedReports,
  hasConfirmedIssueInSession,
} from '@/lib/store';
import {
  REPORT_CATEGORIES,
  type PublicCivicReport,
  type ReportCategory,
} from '@/lib/types';

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export function ExploreFoundation() {
  const [reports, setReports] = useState<PublicCivicReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<ReportCategory | 'All'>('All');
  const [confirmedIds, setConfirmedIds] = useState<Set<string>>(new Set());
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getPublicApprovedReports()
      .then((data) => {
        if (!active) return;
        setReports(data);
        const already = new Set<string>();
        data.forEach((item) => {
          if (hasConfirmedIssueInSession(item.id)) {
            already.add(item.id);
          }
        });
        setConfirmedIds(already);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    if (selectedCategory === 'All') return reports;
    return reports.filter((r) => r.category === selectedCategory);
  }, [reports, selectedCategory]);

  const resolvedCount = useMemo(
    () => reports.filter((r) => r.public_progress === 'Marked Resolved').length,
    [reports]
  );

  const totalConfirmations = useMemo(
    () => reports.reduce((sum, r) => sum + r.upvotes, 0),
    [reports]
  );

  const handleConfirm = async (id: string) => {
    setConfirmingId(id);
    try {
      const result = await confirmIssue(id);
      if (result) {
        setReports((prev) =>
          prev.map((item) =>
            item.id === id ? { ...item, upvotes: result.upvotes } : item
          )
        );
        setConfirmedIds((prev) => {
          const next = new Set(prev);
          next.add(id);
          return next;
        });
      }
    } finally {
      setConfirmingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      {/* Hero section */}
      <section className="rounded-xl border border-civic-border bg-civic-surface p-6 sm:p-8 lg:p-10">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-civic-teal-border bg-civic-teal-bg px-3 py-1 text-xs font-semibold text-civic-teal">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Evidence + Location + Community Awareness</span>
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-civic-ink sm:text-4xl">
              Civic issues verified by people, shared with privacy by design.
            </h1>
            <p className="text-sm leading-relaxed text-civic-muted sm:text-base">
              Report local infrastructure issues anonymously with zero accounts.
              Every photo is stripped of EXIF metadata inside your browser, exact
              coordinates are generalized ~200m for public maps, and a human
              moderator reviews every report before publishing.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/report"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-civic-navy px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-civic-navy-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-civic-navy focus-visible:ring-offset-2"
              >
                <PlusCircle className="h-4 w-4" aria-hidden="true" />
                <span>Report an Issue</span>
              </Link>
              <Link
                href="/track"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-civic-border bg-civic-surface px-5 py-2.5 text-sm font-medium text-civic-ink transition-colors hover:bg-slate-50"
              >
                <Search className="h-4 w-4 text-civic-muted" aria-hidden="true" />
                <span>Track Status</span>
              </Link>
            </div>
          </div>

          {/* Crisp summary stats */}
          <dl className="grid grid-cols-3 gap-3 sm:gap-4 lg:min-w-[340px]">
            <div className="rounded-lg border border-civic-border bg-civic-canvas p-3.5">
              <dt className="text-xs font-medium text-civic-subtle">Verified</dt>
              <dd className="mt-1 text-2xl font-bold tabular-nums text-civic-ink">
                {loading ? '—' : reports.length}
              </dd>
            </div>
            <div className="rounded-lg border border-civic-border bg-civic-canvas p-3.5">
              <dt className="text-xs font-medium text-civic-subtle">Confirmations</dt>
              <dd className="mt-1 text-2xl font-bold tabular-nums text-civic-navy">
                {loading ? '—' : totalConfirmations}
              </dd>
            </div>
            <div className="rounded-lg border border-civic-border bg-civic-canvas p-3.5">
              <dt className="text-xs font-medium text-civic-subtle">Resolved</dt>
              <dd className="mt-1 text-2xl font-bold tabular-nums text-civic-teal">
                {loading ? '—' : resolvedCount}
              </dd>
            </div>
          </dl>
        </div>

        {/* Privacy triad strip */}
        <div className="mt-8 grid gap-3 border-t border-civic-border pt-6 sm:grid-cols-3">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-civic-teal-border bg-civic-teal-bg text-civic-teal">
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-civic-ink">EXIF Stripped Locally</h2>
              <p className="text-xs text-civic-subtle">
                GPS &amp; camera tags removed via HTML5 Canvas before leaving your device.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-civic-teal-border bg-civic-teal-bg text-civic-teal">
              <MapPin className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-civic-ink">~200m Generalized Pins</h2>
              <p className="text-xs text-civic-subtle">
                Exact coordinates stay admin-only; public views show neighborhood areas.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-civic-teal-border bg-civic-teal-bg text-civic-teal">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-civic-ink">Human-Verified Gate</h2>
              <p className="text-xs text-civic-subtle">
                Reports stay hidden until a human moderator approves valid evidence.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Filter pills & verified feed */}
      <section className="mt-10 space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-civic-ink">
              Verified Public Issues
            </h2>
            <p className="text-sm text-civic-subtle">
              Only admin-approved records with generalized coordinates appear below.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by category">
          {(['All', ...REPORT_CATEGORIES] as const).map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`min-h-[38px] rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'border-civic-navy bg-civic-navy text-white'
                    : 'border-civic-border bg-civic-surface text-civic-muted hover:border-slate-300 hover:text-civic-ink'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-80 animate-pulse rounded-xl border border-civic-border bg-civic-surface"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-civic-border bg-civic-surface p-10 text-center">
            <p className="text-sm font-medium text-civic-ink">
              No verified reports match this category yet.
            </p>
            <button
              type="button"
              onClick={() => setSelectedCategory('All')}
              className="mt-3 inline-flex min-h-[40px] items-center rounded-lg border border-civic-border px-4 text-xs font-semibold text-civic-navy hover:bg-slate-50"
            >
              Show All Categories
            </button>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((report) => {
              const isConfirmed = confirmedIds.has(report.id);
              const isResolved = report.public_progress === 'Marked Resolved';
              return (
                <article
                  key={report.id}
                  className="flex flex-col overflow-hidden rounded-xl border border-civic-border bg-civic-surface transition-colors hover:border-slate-300"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-civic-border bg-slate-100">
                    {report.image_data ? (
                      <img
                        src={report.image_data}
                        alt={report.title}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-civic-subtle">
                        No public photo attached
                      </div>
                    )}
                    <span
                      className={`absolute left-3 top-3 inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        isResolved
                          ? 'border-civic-teal-border bg-civic-teal-bg text-civic-teal'
                          : report.severity === 'High'
                            ? 'border-civic-crimson-border bg-civic-crimson-bg text-civic-crimson'
                            : 'border-civic-amber-border bg-civic-amber-bg text-civic-amber'
                      }`}
                    >
                      {isResolved ? 'Resolved' : `${report.severity} Priority`}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-medium">
                      <span className="text-civic-navy">{report.category}</span>
                      <span className="font-mono tabular-nums text-civic-subtle">
                        {report.tracking_id}
                      </span>
                    </div>

                    <h3 className="mt-2 text-base font-semibold leading-snug text-civic-ink">
                      {report.title}
                    </h3>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-civic-muted">
                      {report.description}
                    </p>

                    <div className="mb-4 mt-3 flex items-center gap-1.5 text-xs text-civic-subtle">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-civic-teal" aria-hidden="true" />
                      <span className="truncate">{report.locality}</span>
                    </div>

                    <div className="mt-auto flex items-center justify-between gap-2 border-t border-civic-border pt-3.5 text-xs">
                      <div className="space-y-0.5">
                        <span className="inline-flex items-center gap-1 font-medium text-civic-teal">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{report.public_progress}</span>
                        </span>
                        <div className="font-mono text-[11px] tabular-nums text-civic-subtle">
                          {formatDate(report.created_at)}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={isConfirmed || confirmingId === report.id}
                        onClick={() => handleConfirm(report.id)}
                        className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                          isConfirmed
                            ? 'border-civic-teal-border bg-civic-teal-bg text-civic-teal cursor-default'
                            : 'border-civic-border bg-civic-surface text-civic-ink hover:border-civic-navy hover:text-civic-navy'
                        }`}
                        title="Confirmations / Also Affected"
                      >
                        <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="tabular-nums">{report.upvotes}</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
