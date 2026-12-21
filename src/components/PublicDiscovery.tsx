'use client';

import dynamic from 'next/dynamic';
import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Building2,
  ChevronDown,
  ChevronUp,
  Clock,
  EyeOff,
  LayoutGrid,
  List,
  Map as MapIcon,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  SplitSquareHorizontal,
  X,
} from 'lucide-react';
import { CivicButton } from '@/components/CivicButton';
import type { MapFocusRequest } from '@/components/CivicMap';
import { IssueCard } from '@/components/IssueCard';
import { getCategoryAccent } from '@/lib/format';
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
      <div className="civic-map-grid flex h-[440px] items-center justify-center rounded-[28px] border border-civic-border text-xs font-medium text-civic-subtle dark:border-slate-700 dark:text-slate-400 lg:h-[640px]">
        Loading generalized vector map…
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
  const [hoveredTrackingId, setHoveredTrackingId] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState<MapFocusRequest | null>(null);

  const handleLocateOnMap = (trackingId: string) => {
    setHoveredTrackingId(trackingId);
    setFocusRequest((prev) => ({
      trackingId,
      nonce: (prev?.nonce ?? 0) + 1,
    }));
  };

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
      <CivicButton
        variant="slate"
        size="md"
        icon={showAllReports ? ChevronUp : ChevronDown}
        onClick={() => setShowAllReports((prev) => !prev)}
      >
        {showAllReports
          ? 'Show Less'
          : `Show More Reports (${hiddenCount})`}
      </CivicButton>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-3.5 py-5 sm:px-6 sm:py-8 lg:px-8">
      {/* Compact high-impact hero banner (neumorphic surface) */}
      <section className="civic-neu-card civic-accent-top-teal p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-1.5 md:space-y-2">
            <span className="civic-neu-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold text-teal-800 dark:text-teal-300 md:text-xs">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <span>Evidence + Location + Community Awareness</span>
            </span>

            <h1 className="text-2xl font-bold leading-tight tracking-tight text-civic-ink dark:text-slate-100 sm:text-3xl lg:text-4xl">
              Making Communities Visible.{' '}
              <span className="civic-gradient-text">
                Making Civic Problems Matter.
              </span>
            </h1>

            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 sm:text-sm">
              Document local infrastructure issues with EXIF-stripped evidence,
              generalized ~200m privacy zones, and mandatory human verification.
            </p>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row lg:min-w-[260px] lg:flex-col">
            <CivicButton
              href="/report"
              variant="emerald"
              size="lg"
              icon={Plus}
              filled
              className="w-full"
            >
              Report a Civic Problem
            </CivicButton>
            <CivicButton
              href="/track"
              variant="navy"
              size="md"
              icon={ArrowUpRight}
              iconRotate
              className="w-full"
            >
              Track a Submission
            </CivicButton>
          </div>
        </div>

        {/* Live stat strip (compact 2x2 on mobile, 4-col on desktop) */}
        <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-400/30 pt-4 dark:border-slate-600/40 lg:grid-cols-4">
          <div className="civic-neu-card-sm flex items-center gap-3 p-3.5">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm"
              aria-hidden="true"
            >
              <MapPin className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <dt className="truncate text-[11px] font-medium text-slate-700 dark:text-slate-300 md:text-xs">
                Verified Issues
              </dt>
              <dd className="text-lg font-bold leading-tight tabular-nums text-emerald-700 dark:text-emerald-400 md:text-xl">
                {loading ? '—' : reports.length}
              </dd>
            </div>
          </div>

          <div className="civic-neu-card-sm flex items-center gap-3 p-3.5">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-sm"
              aria-hidden="true"
            >
              <Building2 className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <dt className="truncate text-[11px] font-medium text-slate-700 dark:text-slate-300 md:text-xs">
                Cities Covered
              </dt>
              <dd className="text-lg font-bold leading-tight tabular-nums text-blue-700 dark:text-sky-400 md:text-xl">
                {loading ? '—' : citiesCount}
              </dd>
            </div>
          </div>

          <div className="civic-neu-card-sm flex items-center gap-3 p-3.5">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-sm"
              aria-hidden="true"
            >
              <Clock className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <dt className="truncate text-[11px] font-medium text-slate-700 dark:text-slate-300 md:text-xs">
                Pending Review
              </dt>
              <dd className="flex flex-wrap items-baseline gap-1 md:gap-1.5">
                <span className="text-lg font-bold leading-tight tabular-nums text-amber-700 dark:text-amber-400 md:text-xl">
                  {pendingCount === null ? '—' : pendingCount}
                </span>
                <span className="text-[10px] font-medium text-slate-600 dark:text-slate-400 md:text-[11px]">
                  held privately
                </span>
              </dd>
            </div>
          </div>

          <div className="civic-neu-card-sm flex items-center gap-3 p-3.5 ring-1 ring-teal-500/25 dark:ring-teal-400/30">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-cyan-600 text-white shadow-sm"
              aria-hidden="true"
            >
              <EyeOff className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <dt className="truncate text-[11px] font-semibold text-teal-800 dark:text-teal-300 md:text-xs">
                Privacy Status
              </dt>
              <dd className="text-xs font-bold leading-snug text-teal-700 dark:text-teal-300 md:text-sm">
                EXIF-Stripped Privacy
              </dd>
            </div>
          </div>
        </dl>
      </section>

      {/* Mobile Search + Collapsible Filters Drawer (< md only) */}
      <section className="civic-neu-card mt-5 space-y-2.5 p-4 md:hidden">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <label htmlFor="civic-mobile-search" className="sr-only">
              Search verified issues
            </label>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-600 dark:text-slate-400"
              aria-hidden="true"
            />
            <input
              id="civic-mobile-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search locality or issue…"
              className="civic-neu-inset min-h-[44px] w-full border-0 pl-10 pr-3 text-sm text-civic-ink placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-civic-navy/25 dark:text-slate-100 dark:placeholder:text-slate-400"
            />
          </div>

          <CivicButton
            variant="amber"
            size="sm"
            icon={SlidersHorizontal}
            filled={mobileFiltersOpen || activeFilterChipCount > 0}
            aria-expanded={mobileFiltersOpen}
            onClick={() => setMobileFiltersOpen((prev) => !prev)}
            className="shrink-0"
          >
            {activeFilterChipCount > 0
              ? `Filters (${activeFilterChipCount})`
              : 'Filters'}
          </CivicButton>
        </div>

        {mobileFiltersOpen && (
          <div className="space-y-3 border-t border-slate-400/30 pt-3 dark:border-slate-600/40">
            <div>
              <label
                htmlFor="mobile-severity-filter"
                className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-300"
              >
                Severity
              </label>
              <select
                id="mobile-severity-filter"
                value={selectedSeverity}
                onChange={(e) =>
                  setSelectedSeverity(e.target.value as ReportSeverity | 'All')
                }
                className="civic-neu-inset min-h-[44px] w-full border-0 px-3 text-xs font-semibold text-civic-ink focus:outline-none focus:ring-2 focus:ring-civic-navy/25 dark:bg-[#171c28] dark:text-slate-100"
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
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-300">
                Category
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(['All', ...REPORT_CATEGORIES] as const).map((cat) => {
                  const active = selectedCategory === cat;
                  const dotClass =
                    cat === 'All'
                      ? 'bg-gradient-to-r from-blue-500 to-teal-500'
                      : getCategoryAccent(cat).dotClass;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      aria-pressed={active}
                      className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-all ${
                        active
                          ? 'bg-gradient-to-r from-blue-600 to-teal-600 text-white shadow-md'
                          : 'civic-neu-pill text-civic-ink hover:bg-slate-300/60 dark:text-slate-200 dark:hover:bg-slate-700/70'
                      }`}
                    >
                      {!active && (
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${dotClass}`}
                          aria-hidden="true"
                        />
                      )}
                      <span>{cat}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {hasActiveFilters && (
              <CivicButton
                variant="amber"
                size="sm"
                icon={X}
                onClick={clearFilters}
                className="w-full"
              >
                Clear All Filters
              </CivicButton>
            )}
          </div>
        )}
      </section>

      {/* Desktop Inline Filter Bar (md+ — preserved strictly) */}
      <section className="civic-neu-card mt-6 hidden p-5 md:block">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1">
            <label htmlFor="civic-search-input" className="sr-only">
              Search verified issues by keyword, title, or locality
            </label>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-600 dark:text-slate-400"
              aria-hidden="true"
            />
            <input
              id="civic-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, locality, city, or Tracking ID…"
              className="civic-neu-inset min-h-[44px] w-full border-0 pl-10 pr-4 text-sm text-civic-ink placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-civic-navy/25 dark:text-slate-100 dark:placeholder:text-slate-400"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2">
              <label
                htmlFor="severity-filter"
                className="text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Severity
              </label>
              <select
                id="severity-filter"
                value={selectedSeverity}
                onChange={(e) =>
                  setSelectedSeverity(e.target.value as ReportSeverity | 'All')
                }
                className="civic-neu-inset min-h-[44px] border-0 px-3 text-xs font-semibold text-civic-ink focus:outline-none focus:ring-2 focus:ring-civic-navy/25 dark:bg-[#171c28] dark:text-slate-100"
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
              className="civic-neu-inset hidden p-1 lg:inline-flex"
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
                    className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-2xl px-3 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-civic-navy text-white shadow-sm dark:bg-teal-600'
                        : 'text-slate-700 hover:text-civic-ink dark:text-slate-300 dark:hover:text-white'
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

        <div className="mt-3.5 flex items-center gap-2 border-t border-slate-400/30 pt-3.5 dark:border-slate-600/40">
          <div
            className="no-scrollbar flex min-w-0 flex-1 items-center gap-2 overflow-x-auto py-1"
            role="group"
            aria-label="Filter by civic category"
          >
            {(['All', ...REPORT_CATEGORIES] as const).map((cat) => {
              const active = selectedCategory === cat;
              const dotClass =
                cat === 'All'
                  ? 'bg-gradient-to-r from-blue-500 to-teal-500'
                  : getCategoryAccent(cat).dotClass;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  aria-pressed={active}
                  className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all sm:text-sm ${
                    active
                      ? 'bg-gradient-to-r from-blue-600 to-teal-600 text-white shadow-md'
                      : 'civic-neu-pill text-civic-ink hover:bg-slate-300/60 dark:text-slate-200 dark:hover:bg-slate-700/70'
                  }`}
                >
                  {!active && (
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${dotClass}`}
                      aria-hidden="true"
                    />
                  )}
                  <span>{cat}</span>
                </button>
              );
            })}
          </div>

          {hasActiveFilters && (
            <CivicButton
              variant="amber"
              size="sm"
              icon={X}
              onClick={clearFilters}
              className="ml-auto shrink-0"
            >
              Clear Filters
            </CivicButton>
          )}
        </div>
      </section>

      {/* Results header + Mobile/Tablet (< lg) Feed | Map 2-Tab Switcher */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-civic-ink dark:text-slate-100">
            Verified Public Issues{' '}
            <span className="ml-1 font-mono text-sm font-semibold tabular-nums text-civic-navy dark:text-sky-400">
              ({loading ? '…' : filteredReports.length})
            </span>
          </h2>
          <p className="text-xs text-slate-700 dark:text-slate-400">
            Approved reports only · exact pins remain private to moderators
          </p>
        </div>

        <div
          className="civic-neu-inset inline-flex w-full p-1 lg:hidden"
          role="tablist"
          aria-label="Mobile view switcher"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'feed'}
            onClick={() => setMobileTab('feed')}
            className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-2xl text-xs font-semibold transition-colors ${
              mobileTab === 'feed'
                ? 'bg-civic-navy text-white shadow-sm dark:bg-teal-600'
                : 'text-slate-700 hover:text-civic-ink dark:text-slate-300 dark:hover:text-white'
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
            className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-2xl text-xs font-semibold transition-colors ${
              mobileTab === 'map'
                ? 'bg-civic-navy text-white shadow-sm dark:bg-teal-600'
                : 'text-slate-700 hover:text-civic-ink dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <MapIcon className="h-4 w-4" aria-hidden="true" />
            <span>Map</span>
          </button>
        </div>
      </div>

      {/* Discovery Views */}
      <section className="mt-5">
        {loading || isLgScreen === null ? (
          <div className="grid gap-5 sm:grid-cols-2 sm:gap-8 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="civic-neu-card h-80 animate-pulse"
              />
            ))}
          </div>
        ) : !isLgScreen ? (
          /* Mobile & Tablet (< 1024px): clean single-pane Feed or Map */
          mobileTab === 'map' ? (
            <div className="civic-neu-card p-3 sm:p-4">
              <CivicMap
                reports={filteredReports}
                outerClassName="border-0 shadow-none rounded-[22px]"
                className="h-[420px] sm:h-[500px]"
              />
            </div>
          ) : filteredReports.length === 0 ? (
            <div className="civic-neu-card p-6 text-center sm:p-8">
              <p className="text-sm font-semibold text-civic-ink dark:text-slate-100">
                No verified issues match your current search or filters.
              </p>
              <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">
                Try clearing a filter or broadening your keyword search.
              </p>
              <div className="mt-4 flex justify-center">
                <CivicButton
                  variant="amber"
                  size="md"
                  icon={X}
                  onClick={clearFilters}
                  className="w-full sm:w-auto"
                >
                  Reset All Filters
                </CivicButton>
              </div>
            </div>
          ) : (
            <div className="space-y-5 px-0 py-2 sm:space-y-8">
              <div className="grid gap-5 sm:grid-cols-2 sm:gap-8">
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
          /* Desktop Map Only inside Neumorphic frame */
          <div className="civic-neu-card h-[640px] p-3">
            <CivicMap
              reports={filteredReports}
              outerClassName="h-full border-0 shadow-none rounded-[22px]"
              className="min-h-0 flex-1"
            />
          </div>
        ) : filteredReports.length === 0 ? (
          /* Desktop Empty State */
          <div className="space-y-6">
            {viewMode === 'split' && (
              <div className="civic-neu-card h-[340px] p-3">
                <CivicMap
                  reports={[]}
                  outerClassName="h-full border-0 shadow-none rounded-[22px]"
                  className="min-h-0 flex-1"
                />
              </div>
            )}
            <div className="civic-neu-card p-10 text-center">
              <p className="text-sm font-semibold text-civic-ink dark:text-slate-100">
                No verified issues match your current search or filters.
              </p>
              <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">
                Try clearing a filter or broadening your keyword search.
              </p>
              <div className="mt-5 flex justify-center">
                <CivicButton
                  variant="amber"
                  size="md"
                  icon={X}
                  onClick={clearFilters}
                >
                  Reset All Filters
                </CivicButton>
              </div>
            </div>
          </div>
        ) : viewMode === 'grid' ? (
          /* Desktop Grid View directly on soft neutral canvas */
          <div className="space-y-8 py-2">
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
          <div className="grid items-stretch gap-7 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="civic-neu-card h-[640px] p-3">
                <CivicMap
                  reports={filteredReports}
                  hoveredTrackingId={hoveredTrackingId}
                  focusRequest={focusRequest}
                  outerClassName="h-full border-0 shadow-none rounded-[22px]"
                  className="min-h-0 flex-1"
                />
              </div>
            </div>

            <div className="civic-neu-card flex h-[640px] flex-col overflow-hidden lg:col-span-5">
              {/* Pinned top mini-header */}
              <div className="flex shrink-0 items-center justify-between border-b border-slate-400/30 px-6 py-4 dark:border-slate-600/40">
                <h3 className="text-sm font-bold text-civic-ink dark:text-slate-100">
                  Verified Reports{' '}
                  <span className="font-mono text-xs font-semibold tabular-nums text-civic-navy dark:text-sky-400">
                    ({filteredReports.length})
                  </span>
                </h3>
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Hover or locate to sync map
                </span>
              </div>

              {/* Independently scrollable viewport with generous padding for unclipped shadows */}
              <div className="civic-thin-scroll flex-1 space-y-8 overflow-y-auto px-8 py-8">
                {visibleReports.map((report) => (
                  <IssueCard
                    key={report.id}
                    report={report}
                    isConfirmed={confirmedIds.has(report.id)}
                    isConfirming={confirmingId === report.id}
                    onConfirm={(id) => void handleConfirm(id)}
                    onHoverChange={setHoveredTrackingId}
                    onLocateOnMap={handleLocateOnMap}
                    isMapFocused={
                      hoveredTrackingId === report.tracking_id ||
                      focusRequest?.trackingId === report.tracking_id
                    }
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
