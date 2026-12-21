'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  ChevronDown,
  ChevronUp,
  Clock,
  EyeOff,
  LayoutGrid,
  List,
  Map as MapIcon,
  MapPin,
  PlusCircle,
  Search,
  ShieldCheck,
  SlidersHorizontal,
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
      <div className="civic-map-grid flex h-[440px] items-center justify-center rounded-[28px] border border-civic-border text-xs font-medium text-civic-subtle lg:h-[640px]">
        Loading generalized civic map…
      </div>
    ),
  }
);

type ViewMode = 'split' | 'map' | 'grid';
type MobileTab = 'feed' | 'map';

const INITIAL_VISIBLE_COUNT = 6;

export function PublicDiscovery() {
  const [reports, setReports] = useState<PublicCivicReport[]>([]);
  const [pendingCount, setPendingCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ReportCategory | 'All'>('All');
  const [selectedSeverity, setSelectedSeverity] = useState<ReportSeverity | 'All'>('All');
  const [viewMode, setViewMode] = useState<ViewMode>('split');
  const [mobileTab, setMobileTab] = useState<MobileTab>('feed');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [showAllReports, setShowAllReports] = useState(false);
  const [isLgScreen, setIsLgScreen] = useState<boolean | null>(null);

  const [confirmedIds, setConfirmedIds] = useState<Set<string>>(new Set());
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    setIsLgScreen(mq.matches);
    const handler = (event: MediaQueryListEvent) => setIsLgScreen(event.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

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

  // Reset pagination whenever filters change
  useEffect(() => {
    setShowAllReports(false);
  }, [searchQuery, selectedCategory, selectedSeverity]);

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

  const visibleReports = useMemo(
    () =>
      showAllReports
        ? filteredReports
        : filteredReports.slice(0, INITIAL_VISIBLE_COUNT),
    [filteredReports, showAllReports]
  );

  const hasOverflowReports = filteredReports.length > INITIAL_VISIBLE_COUNT;
  const hiddenCount = Math.max(0, filteredReports.length - INITIAL_VISIBLE_COUNT);

  const citiesCount = useMemo(() => {
    const unique = new Set(
      reports
        .filter((report) => report.status === 'APPROVED')
        .map((report) => report.city.trim().toLowerCase())
        .filter(Boolean)
    );
    return unique.size;
  }, [reports]);

  const activeFilterChipCount =
    (selectedCategory !== 'All' ? 1 : 0) + (selectedSeverity !== 'All' ? 1 : 0);

  const hasActiveFilters =
    searchQuery.trim().length > 0 || activeFilterChipCount > 0;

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

  const showMoreButton = hasOverflowReports && (
    <div className="pt-2 text-center">
      <button
        type="button"
        onClick={() => setShowAllReports((prev) => !prev)}
        className="civic-neu-btn inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-5 text-xs font-semibold"
      >
        {showAllReports ? (
          <>
            <ChevronUp className="h-4 w-4" aria-hidden="true" />
            <span>Show Less</span>
          </>
        ) : (
          <>
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
            <span>Show More Reports ({hiddenCount} more)</span>
          </>
        )}
      </button>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 sm:py-8 lg:px-8">
      {/* Compact high-impact hero banner (tighter on mobile, preserved on desktop) */}
      <section className="rounded-xl border border-civic-border bg-civic-surface p-4 sm:p-7">
        <div className="flex flex-col gap-4 md:gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-2 md:space-y-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-civic-teal-border bg-civic-teal-bg px-2.5 py-0.5 text-[11px] font-semibold text-civic-teal md:px-3 md:py-1 md:text-xs">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Evidence + Location + Community Awareness</span>
            </span>

            <h1 className="text-xl font-bold leading-tight tracking-tight text-civic-ink sm:text-3xl lg:text-4xl">
              Making Communities Visible. Making Civic Problems Matter.
            </h1>

            <p className="text-xs leading-relaxed text-civic-muted sm:text-sm">
              CivicLens combines{' '}
              <strong className="font-semibold text-civic-ink">
                Evidence + Location + Community Awareness
              </strong>{' '}
              into a privacy-first public map: photos are EXIF-stripped locally,
              public pins are generalized ~200m, and every report is verified by a
              human moderator before publication.
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row md:gap-2.5 lg:min-w-[230px] lg:flex-col">
            <Link
              href="/report"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-civic-navy px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-civic-navy-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-civic-navy focus-visible:ring-offset-2"
            >
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              <span>Report a Civic Problem</span>
            </Link>
            <Link
              href="/track"
              className="hidden min-h-[44px] items-center justify-center gap-2 rounded-lg border border-civic-border bg-civic-surface px-5 py-2.5 text-sm font-semibold text-civic-ink transition-colors hover:bg-slate-50 sm:inline-flex"
            >
              <Search className="h-4 w-4 text-civic-muted" aria-hidden="true" />
              <span>Track a Submission</span>
            </Link>
          </div>
        </div>

        {/* Live stat strip (compact 2x2 on mobile, 4-col on desktop) */}
        <dl className="mt-4 grid grid-cols-2 gap-2.5 border-t border-civic-border pt-4 md:mt-6 md:gap-3 md:pt-5 lg:grid-cols-4">
          <div className="rounded-lg border border-civic-border bg-civic-canvas px-3 py-2.5 md:px-3.5 md:py-3">
            <dt className="flex items-center gap-1.5 text-[11px] font-medium text-civic-subtle md:text-xs">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-civic-teal" aria-hidden="true" />
              <span>Verified Issues</span>
            </dt>
            <dd className="mt-0.5 text-lg font-bold tabular-nums text-civic-ink md:mt-1 md:text-xl">
              {loading ? '—' : reports.length}
            </dd>
          </div>

          <div className="rounded-lg border border-civic-border bg-civic-canvas px-3 py-2.5 md:px-3.5 md:py-3">
            <dt className="flex items-center gap-1.5 text-[11px] font-medium text-civic-subtle md:text-xs">
              <Building2 className="h-3.5 w-3.5 shrink-0 text-civic-navy" aria-hidden="true" />
              <span>Cities Covered</span>
            </dt>
            <dd className="mt-0.5 text-lg font-bold tabular-nums text-civic-ink md:mt-1 md:text-xl">
              {loading ? '—' : citiesCount}
            </dd>
          </div>

          <div className="rounded-lg border border-civic-border bg-civic-canvas px-3 py-2.5 md:px-3.5 md:py-3">
            <dt className="flex items-center gap-1.5 text-[11px] font-medium text-civic-subtle md:text-xs">
              <Clock className="h-3.5 w-3.5 shrink-0 text-civic-amber" aria-hidden="true" />
              <span>Pending Review</span>
            </dt>
            <dd className="mt-0.5 flex flex-wrap items-baseline gap-1 md:mt-1 md:gap-1.5">
              <span className="text-lg font-bold tabular-nums text-civic-ink md:text-xl">
                {pendingCount === null ? '—' : pendingCount}
              </span>
              <span className="text-[10px] font-medium text-civic-subtle md:text-[11px]">
                held privately
              </span>
            </dd>
          </div>

          <div className="rounded-lg border border-civic-teal-border bg-civic-teal-bg px-3 py-2.5 md:px-3.5 md:py-3">
            <dt className="flex items-center gap-1.5 text-[11px] font-semibold text-civic-teal md:text-xs">
              <EyeOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Privacy Status</span>
            </dt>
            <dd className="mt-0.5 text-xs font-bold leading-snug text-civic-ink md:mt-1 md:text-sm">
              EXIF-Stripped Privacy
            </dd>
          </div>
        </dl>
      </section>

      {/* Mobile Search + Collapsible Filters Drawer (< md only) */}
      <section className="mt-4 space-y-2.5 rounded-xl border border-civic-border bg-civic-surface p-3.5 md:hidden">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <label htmlFor="civic-mobile-search" className="sr-only">
              Search verified issues
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-civic-subtle"
              aria-hidden="true"
            />
            <input
              id="civic-mobile-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search locality or issue…"
              className="min-h-[44px] w-full rounded-lg border border-civic-border bg-civic-canvas pl-9 pr-3 text-sm text-civic-ink placeholder:text-civic-subtle focus:border-civic-navy focus:bg-civic-surface focus:outline-none focus:ring-2 focus:ring-civic-navy/15"
            />
          </div>

          <button
            type="button"
            onClick={() => setMobileFiltersOpen((prev) => !prev)}
            aria-expanded={mobileFiltersOpen}
            className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors ${
              mobileFiltersOpen || activeFilterChipCount > 0
                ? 'border-civic-navy bg-civic-navy text-white'
                : 'border-civic-border bg-civic-surface text-civic-ink'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            <span>
              Filters
              {activeFilterChipCount > 0 ? ` (${activeFilterChipCount})` : ''}
            </span>
          </button>
        </div>

        {mobileFiltersOpen && (
          <div className="space-y-3 border-t border-civic-border pt-3">
            <div>
              <label
                htmlFor="mobile-severity-filter"
                className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-civic-subtle"
              >
                Severity
              </label>
              <select
                id="mobile-severity-filter"
                value={selectedSeverity}
                onChange={(e) =>
                  setSelectedSeverity(e.target.value as ReportSeverity | 'All')
                }
                className="min-h-[44px] w-full rounded-lg border border-civic-border bg-civic-canvas px-3 text-xs font-semibold text-civic-ink focus:border-civic-navy focus:outline-none"
              >
                <option value="All">All Severities</option>
                {REPORT_SEVERITIES.map((sev) => (
                  <option key={sev} value={sev}>
                    {sev} Priority
                  </option>
                ))}
              </select>
            </div>

            <div>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-civic-subtle">
                Category
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(['All', ...REPORT_CATEGORIES] as const).map((cat) => {
                  const active = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      aria-pressed={active}
                      className={`min-h-[40px] rounded-full border px-3 text-xs font-medium transition-colors ${
                        active
                          ? 'border-civic-navy bg-civic-navy text-white'
                          : 'border-civic-border bg-civic-canvas text-civic-muted'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex min-h-[40px] w-full items-center justify-center gap-1 rounded-lg border border-civic-border bg-civic-canvas text-xs font-semibold text-civic-navy"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear All Filters</span>
              </button>
            )}
          </div>
        )}
      </section>

      {/* Desktop Inline Filter Bar (md+ — preserved strictly) */}
      <section className="mt-6 hidden rounded-xl border border-civic-border bg-civic-surface p-5 md:block">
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
              className="hidden rounded-lg border border-civic-border bg-civic-canvas p-1 lg:inline-flex"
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
                    className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-civic-navy text-white'
                        : 'text-civic-muted hover:text-civic-ink'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{option.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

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
                  className={`min-h-[40px] rounded-full border px-3 text-xs font-medium transition-colors ${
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
              className="ml-auto inline-flex min-h-[40px] items-center gap-1 rounded-full px-3 text-xs font-semibold text-civic-navy hover:bg-slate-100"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear Filters</span>
            </button>
          )}
        </div>
      </section>

      {/* Results header + Mobile/Tablet (< lg) Feed | Map 2-Tab Switcher */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 md:mt-6">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-civic-ink">
            Verified Public Issues{' '}
            <span className="ml-1 font-mono text-sm font-medium tabular-nums text-civic-subtle">
              ({loading ? '…' : filteredReports.length})
            </span>
          </h2>
          <p className="text-xs text-civic-subtle">
            Approved reports only · exact pins remain private to moderators
          </p>
        </div>

        <div
          className="inline-flex w-full rounded-xl border border-civic-border bg-civic-surface p-1 lg:hidden"
          role="tablist"
          aria-label="Mobile view switcher"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'feed'}
            onClick={() => setMobileTab('feed')}
            className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg text-xs font-semibold transition-colors ${
              mobileTab === 'feed'
                ? 'bg-civic-navy text-white'
                : 'text-civic-muted hover:text-civic-ink'
            }`}
          >
            <List className="h-4 w-4" aria-hidden="true" />
            <span>Feed ({filteredReports.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'map'}
            onClick={() => setMobileTab('map')}
            className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg text-xs font-semibold transition-colors ${
              mobileTab === 'map'
                ? 'bg-civic-navy text-white'
                : 'text-civic-muted hover:text-civic-ink'
            }`}
          >
            <MapIcon className="h-4 w-4" aria-hidden="true" />
            <span>Map</span>
          </button>
        </div>
      </div>

      {/* Discovery Views */}
      <section className="mt-4">
        {loading || isLgScreen === null ? (
          <div className="civic-neu-stage p-6 sm:p-8">
            <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="civic-neu-card h-80 animate-pulse"
                />
              ))}
            </div>
          </div>
        ) : !isLgScreen ? (
          /* Mobile & Tablet (< 1024px): clean single-pane Feed or Map */
          mobileTab === 'map' ? (
            <CivicMap
              reports={filteredReports}
              className="h-[440px] sm:h-[520px]"
            />
          ) : filteredReports.length === 0 ? (
            <div className="rounded-2xl border border-civic-border bg-civic-surface p-8 text-center">
              <p className="text-sm font-semibold text-civic-ink">
                No verified issues match your current search or filters.
              </p>
              <p className="mt-1 text-xs text-civic-subtle">
                Try clearing a filter or broadening your keyword search.
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 inline-flex min-h-[44px] items-center rounded-lg bg-civic-navy px-4 text-xs font-semibold text-white hover:bg-civic-navy-hover"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <div className="civic-neu-stage space-y-8 px-6 py-7 sm:p-8">
              <div className="grid gap-8 sm:grid-cols-2">
                {visibleReports.map((report) => (
                  <IssueCard
                    key={report.id}
                    report={report}
                    isConfirmed={confirmedIds.has(report.id)}
                    isConfirming={confirmingId === report.id}
                    onConfirm={(id) => void handleConfirm(id)}
                  />
                ))}
              </div>
              {showMoreButton}
            </div>
          )
        ) : viewMode === 'map' ? (
          /* Desktop Map Only */
          <CivicMap
            reports={filteredReports}
            outerClassName="h-[640px]"
            className="min-h-0 flex-1"
          />
        ) : filteredReports.length === 0 ? (
          /* Desktop Empty State */
          <div className="space-y-4">
            {viewMode === 'split' && (
              <CivicMap
                reports={[]}
                outerClassName="h-[340px]"
                className="min-h-0 flex-1"
              />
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
                className="mt-4 inline-flex min-h-[44px] items-center rounded-lg bg-civic-navy px-4 text-xs font-semibold text-white hover:bg-civic-navy-hover"
              >
                Reset All Filters
              </button>
            </div>
          </div>
        ) : viewMode === 'grid' ? (
          /* Desktop Grid View inside generous Neumorphic stage */
          <div className="civic-neu-stage space-y-8 p-8">
            <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {visibleReports.map((report) => (
                <IssueCard
                  key={report.id}
                  report={report}
                  isConfirmed={confirmedIds.has(report.id)}
                  isConfirming={confirmingId === report.id}
                  onConfirm={(id) => void handleConfirm(id)}
                />
              ))}
            </div>
            {showMoreButton}
          </div>
        ) : (
          /* Desktop Split View: Map and List STRICTLY height-locked to 640px */
          <div className="grid items-stretch gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <CivicMap
                reports={filteredReports}
                outerClassName="h-[640px]"
                className="min-h-0 flex-1"
              />
            </div>

            <div className="civic-neu-stage flex h-[640px] flex-col overflow-hidden lg:col-span-5">
              {/* Pinned top mini-header */}
              <div className="flex shrink-0 items-center justify-between border-b border-slate-300/70 px-6 py-4">
                <h3 className="text-sm font-bold text-civic-ink">
                  Verified Reports{' '}
                  <span className="font-mono text-xs font-semibold tabular-nums text-civic-navy">
                    ({filteredReports.length})
                  </span>
                </h3>
                <span className="text-[11px] font-medium text-slate-600">
                  Scroll to browse
                </span>
              </div>

              {/* Independently scrollable viewport with generous padding for unclipped 15px shadows */}
              <div className="civic-thin-scroll flex-1 space-y-8 overflow-y-auto px-8 py-8">
                {visibleReports.map((report) => (
                  <IssueCard
                    key={report.id}
                    report={report}
                    isConfirmed={confirmedIds.has(report.id)}
                    isConfirming={confirmingId === report.id}
                    onConfirm={(id) => void handleConfirm(id)}
                    compact
                  />
                ))}
                {showMoreButton}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
