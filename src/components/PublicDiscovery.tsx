'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Clock,
  EyeOff,
  LayoutGrid,
  Map as MapIcon,
  MapPin,
  PlusCircle,
  Search,
  ShieldCheck,
  SplitSquareHorizontal,
  X,
} from 'lucide-react';
import { IssueCard } from '@/components/IssueCard';
import {
  confirmIssue,
  getPendingReviewCount,
  getPublicApprovedReports,
  hasConfirmedIssueInSession,
} from '@/lib/store';
import {
  REPORT_CATEGORIES,
  REPORT_SEVERITIES,
  type PublicCivicReport,
  type ReportCategory,
  type ReportSeverity,
} from '@/lib/types';

const CivicMap = dynamic(
  () => import('@/components/CivicMap').then((mod) => mod.CivicMap),
  {
    ssr: false,
    loading: () => (
      <div className="civic-map-grid flex h-[440px] items-center justify-center rounded-xl border border-civic-border text-xs font-medium text-civic-subtle">
        Loading generalized civic map…
      </div>
    ),
  }
);

type ViewMode = 'split' | 'map' | 'grid';

export function PublicDiscovery() {
  const [reports, setReports] = useState<PublicCivicReport[]>([]);
  const [pendingCount, setPendingCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ReportCategory | 'All'>('All');
  const [selectedSeverity, setSelectedSeverity] = useState<ReportSeverity | 'All'>('All');
  const [viewMode, setViewMode] = useState<ViewMode>('split');

  const [confirmedIds, setConfirmedIds] = useState<Set<string>>(new Set());
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([getPublicApprovedReports(), getPendingReviewCount()])
      .then(([approvedData, pending]) => {
        if (!active) return;
        setReports(approvedData);
        setPendingCount(pending);

        const already = new Set<string>();
        for (const item of approvedData) {
          if (hasConfirmedIssueInSession(item.id)) {
            already.add(item.id);
          }
        }
        setConfirmedIds(already);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reports.filter((report) => {
      if (report.status !== 'APPROVED') return false;
      if (selectedCategory !== 'All' && report.category !== selectedCategory) {
        return false;
      }
      if (selectedSeverity !== 'All' && report.severity !== selectedSeverity) {
        return false;
      }
      if (!q) return true;
      return (
        report.title.toLowerCase().includes(q) ||
        report.description.toLowerCase().includes(q) ||
        report.locality.toLowerCase().includes(q) ||
        report.city.toLowerCase().includes(q) ||
        report.state.toLowerCase().includes(q) ||
        report.category.toLowerCase().includes(q) ||
        report.tracking_id.toLowerCase().includes(q)
      );
    });
  }, [reports, searchQuery, selectedCategory, selectedSeverity]);

  const citiesCount = useMemo(() => {
    const unique = new Set(
      reports
        .filter((report) => report.status === 'APPROVED')
        .map((report) => report.city.trim().toLowerCase())
        .filter(Boolean)
    );
    return unique.size;
  }, [reports]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    selectedCategory !== 'All' ||
    selectedSeverity !== 'All';

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All');
    setSelectedSeverity('All');
  };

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
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      {/* Compact high-impact hero banner */}
      <section className="rounded-xl border border-civic-border bg-civic-surface p-5 sm:p-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-civic-teal-border bg-civic-teal-bg px-3 py-1 text-xs font-semibold text-civic-teal">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Evidence + Location + Community Awareness</span>
            </span>

            <h1 className="text-2xl font-bold leading-tight tracking-tight text-civic-ink sm:text-3xl lg:text-4xl">
              Making Communities Visible. Making Civic Problems Matter.
            </h1>

            <p className="text-sm leading-relaxed text-civic-muted">
              CivicLens combines{' '}
              <strong className="font-semibold text-civic-ink">
                Evidence + Location + Community Awareness
              </strong>{' '}
              into a privacy-first public map: photos are EXIF-stripped locally,
              public pins are generalized ~200m, and every report is verified by a
              human moderator before publication.
            </p>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row lg:flex-col lg:min-w-[230px]">
            <Link
              href="/report"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-civic-navy px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-civic-navy-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-civic-navy focus-visible:ring-offset-2"
            >
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              <span>Report a Civic Problem</span>
            </Link>
            <Link
              href="/track"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-civic-border bg-civic-surface px-5 py-2.5 text-sm font-semibold text-civic-ink transition-colors hover:bg-slate-50"
            >
              <Search className="h-4 w-4 text-civic-muted" aria-hidden="true" />
              <span>Track a Submission</span>
            </Link>
          </div>
        </div>

        {/* Live stat strip (pending count only — never lists pending items publicly) */}
        <dl className="mt-6 grid grid-cols-2 gap-3 border-t border-civic-border pt-5 lg:grid-cols-4">
          <div className="rounded-lg border border-civic-border bg-civic-canvas px-3.5 py-3">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-civic-subtle">
              <MapPin className="h-3.5 w-3.5 text-civic-teal" aria-hidden="true" />
              <span>Verified Public Issues</span>
            </dt>
            <dd className="mt-1 text-xl font-bold tabular-nums text-civic-ink">
              {loading ? '—' : reports.length}
            </dd>
          </div>

          <div className="rounded-lg border border-civic-border bg-civic-canvas px-3.5 py-3">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-civic-subtle">
              <Building2 className="h-3.5 w-3.5 text-civic-navy" aria-hidden="true" />
              <span>Cities Covered</span>
            </dt>
            <dd className="mt-1 text-xl font-bold tabular-nums text-civic-ink">
              {loading ? '—' : citiesCount}
            </dd>
          </div>

          <div className="rounded-lg border border-civic-border bg-civic-canvas px-3.5 py-3">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-civic-subtle">
              <Clock className="h-3.5 w-3.5 text-civic-amber" aria-hidden="true" />
              <span>Pending Human Review</span>
            </dt>
            <dd className="mt-1 flex items-baseline gap-1.5">
              <span className="text-xl font-bold tabular-nums text-civic-ink">
                {pendingCount === null ? '—' : pendingCount}
              </span>
              <span className="text-[11px] font-medium text-civic-subtle">
                held privately
              </span>
            </dd>
          </div>

          <div className="rounded-lg border border-civic-teal-border bg-civic-teal-bg px-3.5 py-3">
            <dt className="flex items-center gap-1.5 text-xs font-semibold text-civic-teal">
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Privacy Status</span>
            </dt>
            <dd className="mt-1 text-sm font-bold text-civic-ink">
              EXIF-Stripped Privacy
            </dd>
          </div>
        </dl>
      </section>

      {/* Interactive Filter Bar */}
      <section className="mt-6 rounded-xl border border-civic-border bg-civic-surface p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1">
            <label htmlFor="civic-search-input" className="sr-only">
              Search verified issues by keyword, title, or locality
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-civic-subtle"
              aria-hidden="true"
            />
            <input
              id="civic-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, locality, city, or Tracking ID…"
              className="min-h-[44px] w-full rounded-lg border border-civic-border bg-civic-canvas pl-10 pr-4 text-sm text-civic-ink placeholder:text-civic-subtle focus:border-civic-navy focus:bg-civic-surface focus:outline-none focus:ring-2 focus:ring-civic-navy/15"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2">
              <label
                htmlFor="severity-filter"
                className="text-xs font-semibold text-civic-subtle"
              >
                Severity
              </label>
              <select
                id="severity-filter"
                value={selectedSeverity}
                onChange={(e) =>
                  setSelectedSeverity(e.target.value as ReportSeverity | 'All')
                }
                className="min-h-[44px] rounded-lg border border-civic-border bg-civic-surface px-3 text-xs font-semibold text-civic-ink focus:border-civic-navy focus:outline-none focus:ring-2 focus:ring-civic-navy/15"
              >
                <option value="All">All Severities</option>
                {REPORT_SEVERITIES.map((sev) => (
                  <option key={sev} value={sev}>
                    {sev} Priority
                  </option>
                ))}
              </select>
            </div>

            <div
              className="inline-flex rounded-lg border border-civic-border bg-civic-canvas p-1"
              role="group"
              aria-label="Choose discovery view layout"
            >
              {(
                [
                  { id: 'split', label: 'Map + List', icon: SplitSquareHorizontal },
                  { id: 'map', label: 'Map Only', icon: MapIcon },
                  { id: 'grid', label: 'Grid View', icon: LayoutGrid },
                ] as const
              ).map((option) => {
                const Icon = option.icon;
                const active = viewMode === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setViewMode(option.id)}
                    aria-pressed={active}
                    className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-civic-navy text-white'
                        : 'text-civic-muted hover:text-civic-ink'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">{option.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Category pills */}
        <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-civic-border pt-3.5">
          <div
            className="flex flex-wrap gap-1.5"
            role="group"
            aria-label="Filter by civic category"
          >
            {(['All', ...REPORT_CATEGORIES] as const).map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  aria-pressed={active}
                  className={`min-h-[36px] rounded-full border px-3 text-xs font-medium transition-colors ${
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

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="ml-auto inline-flex min-h-[36px] items-center gap-1 rounded-full px-3 text-xs font-semibold text-civic-navy hover:bg-slate-100"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear Filters</span>
            </button>
          )}
        </div>
      </section>

      {/* Results header */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold tracking-tight text-civic-ink">
          Verified Public Issues{' '}
          <span className="ml-1 font-mono text-sm font-medium tabular-nums text-civic-subtle">
            ({loading ? '…' : filteredReports.length})
          </span>
        </h2>
        <p className="text-xs text-civic-subtle">
          Showing approved reports only · exact pins remain private to moderators
        </p>
      </div>

      {/* Discovery Views */}
      <section className="mt-4">
        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-80 animate-pulse rounded-xl border border-civic-border bg-civic-surface"
              />
            ))}
          </div>
        ) : viewMode === 'map' ? (
          <CivicMap reports={filteredReports} className="h-[520px] sm:h-[600px]" />
        ) : filteredReports.length === 0 ? (
          <div className="space-y-4">
            {viewMode === 'split' && (
              <CivicMap reports={[]} className="h-[300px]" />
            )}
            <div className="rounded-xl border border-civic-border bg-civic-surface p-10 text-center">
              <p className="text-sm font-semibold text-civic-ink">
                No verified issues match your current search or filters.
              </p>
              <p className="mt-1 text-xs text-civic-subtle">
                Try clearing a filter or broadening your keyword search.
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 inline-flex min-h-[40px] items-center rounded-lg bg-civic-navy px-4 text-xs font-semibold text-white hover:bg-civic-navy-hover"
              >
                Reset All Filters
              </button>
            </div>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredReports.map((report) => (
              <IssueCard
                key={report.id}
                report={report}
                isConfirmed={confirmedIds.has(report.id)}
                isConfirming={confirmingId === report.id}
                onConfirm={(id) => void handleConfirm(id)}
              />
            ))}
          </div>
        ) : (
          <div className="grid items-start gap-5 lg:grid-cols-12">
            <div className="lg:sticky lg:top-20 lg:col-span-7">
              <CivicMap
                reports={filteredReports}
                className="h-[360px] sm:h-[440px] lg:h-[600px]"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
              {filteredReports.map((report) => (
                <IssueCard
                  key={report.id}
                  report={report}
                  isConfirmed={confirmedIds.has(report.id)}
                  isConfirming={confirmingId === report.id}
                  onConfirm={(id) => void handleConfirm(id)}
                  compact
                />
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
