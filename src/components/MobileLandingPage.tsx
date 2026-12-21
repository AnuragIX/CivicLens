'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  CheckCircle2,
  EyeOff,
  MapPin,
  Plus,
  RotateCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  formatLocationLabel,
  getSeverityBadgeClasses,
} from '@/lib/format';
import type { PublicCivicReport } from '@/lib/types';

const CivicDioramaThree = dynamic(
  () =>
    import('@/components/CivicDioramaThree').then(
      (mod) => mod.CivicDioramaThree
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center text-xs font-medium text-slate-300">
        Loading interactive 3D diorama…
      </div>
    ),
  }
);

const HeroMapStage3D = dynamic(
  () =>
    import('@/components/HeroMapStage3D').then((mod) => mod.HeroMapStage3D),
  {
    ssr: false,
    loading: () => (
      <div className="overflow-hidden rounded-[24px] border border-slate-200/90 bg-white shadow-[0_8px_24px_rgba(15,23,42,0.06)] dark:border-slate-800 dark:bg-[#1b2232]">
        <div className="civic-map-grid flex h-[255px] items-center justify-center text-xs font-medium text-slate-500 dark:text-slate-400">
          Loading portrait 3D map…
        </div>
      </div>
    ),
  }
);

const PRIVACY_ROWS = [
  {
    title: 'On-Device EXIF Stripper',
    summary: 'Canvas re-encoding removes GPS & camera metadata locally.',
    icon: EyeOff,
    iconBg: 'bg-teal-600',
  },
  {
    title: '90–160m Coordinate Offset',
    summary: 'Exact location stays private; public map shows ~200m zone.',
    icon: MapPin,
    iconBg: 'bg-[#1E3A5F] dark:bg-blue-600',
  },
  {
    title: 'AI Flag + Human Gate',
    summary: 'Nothing publishes without human review; rejected files purge.',
    icon: ShieldCheck,
    iconBg: 'bg-emerald-600',
  },
] as const;

const MOBILE_LOOP_STEPS = [
  '1. Capture',
  '2. Strip EXIF',
  '3. Human Review',
  '4. Live QR',
] as const;

function MobileQrMotif() {
  const cells = [
    1, 1, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1,
    1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 1,
    1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1,
    1, 0, 0, 0, 1, 0, 1, 1, 1, 0, 0, 0, 1,
    1, 1, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1,
    0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0,
    1, 0, 1, 1, 0, 1, 0, 1, 0, 1, 1, 0, 1,
    0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 0, 1, 0,
    1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1,
    1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 1, 0, 0,
    1, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1, 1, 0,
    1, 0, 0, 0, 1, 0, 1, 1, 0, 0, 0, 1, 1,
    1, 1, 1, 1, 1, 0, 0, 1, 1, 1, 0, 1, 0,
  ];
  return (
    <svg
      width="68"
      height="68"
      viewBox="0 0 13 13"
      aria-hidden="true"
      className="shrink-0 rounded-xl border border-slate-200 bg-white p-1"
    >
      {cells.map((filled, idx) => {
        if (!filled) return null;
        return (
          <rect
            key={idx}
            x={idx % 13}
            y={Math.floor(idx / 13)}
            width="0.92"
            height="0.92"
            rx="0.16"
            fill="#0F172A"
          />
        );
      })}
    </svg>
  );
}

interface MobileLandingPageProps {
  reports: PublicCivicReport[];
  loading: boolean;
  citiesCount: number;
  sampleTrackingId: string;
}

export function MobileLandingPage({
  reports,
  loading,
  citiesCount,
  sampleTrackingId,
}: MobileLandingPageProps) {
  const [shieldActive, setShieldActive] = useState(true);
  const [stripped, setStripped] = useState(false);
  const [passFlipped, setPassFlipped] = useState(false);

  const samplePhotoReport = reports.find((r) => Boolean(r.image_data)) ?? null;

  return (
    <div className="w-full bg-[#eef1f5] dark:bg-[#111620]">
      {/* SECTION 1 — Full-Bleed Light/Dark Three.js 3D Hero */}
      <section className="flex min-h-[calc(100svh-104px)] w-full flex-col justify-center gap-3 bg-white py-3 text-slate-900 dark:bg-[#151922] dark:text-white">
        {/* Top bar */}
        <div className="flex items-center justify-between px-4">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Drag to spin 3D
          </span>

          <div
            role="tablist"
            aria-label="Toggle exact pin vs ~200m privacy shield"
            className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 p-0.5 text-[11px] font-semibold dark:border-slate-700 dark:bg-slate-800/90"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!shieldActive}
              onClick={() => setShieldActive(false)}
              className={`min-h-[30px] rounded-full px-2.5 transition-colors ${
                !shieldActive
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-slate-700 dark:text-slate-200'
              }`}
            >
              Exact
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={shieldActive}
              onClick={() => setShieldActive(true)}
              className={`min-h-[30px] rounded-full px-2.5 transition-colors ${
                shieldActive
                  ? 'bg-teal-600 text-white shadow-sm'
                  : 'text-slate-700 dark:text-slate-200'
              }`}
            >
              ~200m Shield
            </button>
          </div>
        </div>

        {/* Center 3D Stage with explicit concrete viewport-proportioned height (never collapses to 0px!) */}
        <div className="relative h-[46svh] min-h-[340px] max-h-[430px] w-full">
          <CivicDioramaThree
            mode="hero-mobile"
            shieldActive={shieldActive}
          />
        </div>

        {/* Bottom Copy & Actions directly on white / dark surface */}
        <div className="space-y-3 px-5 pb-3 pt-1">
          <div className="space-y-1.5">
            <h1 className="text-[1.45rem] font-bold leading-[1.12] tracking-tight text-slate-900 dark:text-white min-[390px]:text-[1.52rem]">
              <span className="block whitespace-nowrap">
                Making Communities Visible.
              </span>
              <span className="block whitespace-nowrap text-teal-700 dark:text-teal-400">
                Making Civic Issues Matter.
              </span>
            </h1>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                {loading ? '—' : reports.length}
              </span>{' '}
              verified ·{' '}
              <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                {loading ? '—' : citiesCount}
              </span>{' '}
              {citiesCount === 1 ? 'locality' : 'localities'} · EXIF-stripped · 0 accounts
            </p>
          </div>

          <div className="grid grid-cols-12 gap-2.5">
            <Link
              href="/explore"
              className="col-span-7 flex h-12 items-center justify-center gap-1.5 rounded-full bg-emerald-600 text-sm font-bold text-white shadow-sm transition-colors hover:bg-emerald-700 active:scale-[0.98]"
            >
              <span>Explore Live Map</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>
            <Link
              href="/report"
              className="col-span-5 flex h-12 items-center justify-center gap-1.5 rounded-full border border-slate-300 bg-slate-100 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-200 active:scale-[0.98] dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Report</span>
            </Link>
          </div>

          <p className="flex items-center justify-center gap-1 pt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            <span>Scroll to inspect live map</span>
            <ArrowDown className="h-3 w-3" aria-hidden="true" />
          </p>
        </div>
      </section>

      {/* SECTION 2 — Live Neighborhood Map */}
      <section className="space-y-3 px-4 py-8">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            Live Neighborhood Map
          </h2>
          <Link
            href="/explore"
            className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-400"
          >
            <span>Open Full Map</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
        <HeroMapStage3D reports={reports} variant="mobile" />
      </section>

      {/* SECTION 3 — Real-Photo Interactive EXIF X-Ray */}
      <section className="space-y-3 px-4 py-4">
        <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
          Built-In Citizen Privacy
        </h2>

        <div className="overflow-hidden rounded-[24px] border border-slate-200/90 bg-white shadow-[0_8px_24px_rgba(15,23,42,0.06)] dark:border-slate-800 dark:bg-[#1b2232] dark:shadow-[0_8px_24px_rgba(0,0,0,0.35)]">
          <div className="border-b border-slate-200/80 bg-slate-100/90 p-2.5 dark:border-slate-800 dark:bg-[#141a26]">
            <div
              className="grid grid-cols-2 gap-1 rounded-full bg-slate-200/80 p-1 dark:bg-slate-900"
              role="tablist"
              aria-label="Toggle EXIF metadata preview"
            >
              <button
                type="button"
                role="tab"
                aria-selected={!stripped}
                onClick={() => setStripped(false)}
                className={`min-h-[36px] rounded-full text-xs font-semibold transition-colors ${
                  !stripped
                    ? 'bg-red-600 text-white shadow-sm'
                    : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                Original Photo
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={stripped}
                onClick={() => setStripped(true)}
                className={`min-h-[36px] rounded-full text-xs font-semibold transition-colors ${
                  stripped
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                After CivicLens
              </button>
            </div>
          </div>

          <div className="relative h-[195px] w-full overflow-hidden bg-slate-900">
            {samplePhotoReport?.image_data ? (
              <img
                src={samplePhotoReport.image_data}
                alt={samplePhotoReport.title}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="civic-map-grid flex h-full w-full items-center justify-center text-xs font-medium text-slate-300">
                Verified photo preview
              </div>
            )}

            <div
              className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${
                stripped ? 'bg-slate-950/15' : 'bg-slate-950/35'
              }`}
              aria-hidden="true"
            />

            <div
              aria-hidden={stripped}
              className={`pointer-events-none absolute inset-0 flex flex-col items-start justify-between p-3.5 transition-all duration-300 ${
                stripped
                  ? '-translate-y-3 scale-95 opacity-0'
                  : 'translate-y-0 scale-100 opacity-100'
              }`}
            >
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-3 py-1 text-[11px] font-semibold text-white shadow-md">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>EXIF GPS · Exposed</span>
              </span>
              <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-red-600 px-3 py-1 text-[11px] font-semibold text-white shadow-md">
                <span>Device Model · Exposed</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-3 py-1 text-[11px] font-semibold text-white shadow-md">
                <span>Timestamp · Exposed</span>
              </span>
            </div>

            <div
              aria-hidden={!stripped}
              className={`pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 transition-all duration-300 ${
                stripped ? 'scale-100 opacity-100' : 'scale-90 opacity-0'
              }`}
            >
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-lg">
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>EXIF Stripped · Clean JPEG Pixels</span>
              </span>
              <span className="rounded-full bg-teal-600 px-3 py-1 text-[11px] font-semibold text-white shadow-md">
                ~200m Public Zone
              </span>
            </div>
          </div>

          <ul className="divide-y divide-slate-200/80 px-4 dark:divide-slate-800">
            {PRIVACY_ROWS.map((row) => {
              const Icon = row.icon;
              return (
                <li key={row.title} className="flex items-start gap-3 py-3.5">
                  <span
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white ${row.iconBg}`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      {row.title}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {row.summary}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* SECTION 4 — Horizontal Snap Carousel ("Live Near You") */}
      <section className="space-y-3 px-4 py-8">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            Live Near You
          </h2>
          <Link
            href="/explore"
            className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-400"
          >
            <span>View all ({loading ? '—' : reports.length})</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4 pb-2">
          {loading
            ? [1, 2].map((n) => (
                <div
                  key={n}
                  className="h-64 w-[80vw] max-w-[300px] shrink-0 animate-pulse snap-center rounded-[22px] border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-[#1b2232]"
                />
              ))
            : reports.slice(0, 6).map((report) => (
                <Link
                  key={report.id}
                  href={`/issue/${encodeURIComponent(report.tracking_id)}`}
                  className="flex w-[80vw] max-w-[300px] shrink-0 snap-center flex-col overflow-hidden rounded-[22px] border border-slate-200/90 bg-white shadow-sm dark:border-slate-800 dark:bg-[#1b2232]"
                >
                  <div className="relative h-40 w-full bg-slate-200 dark:bg-slate-800">
                    {report.image_data ? (
                      <img
                        src={report.image_data}
                        alt={report.title}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-slate-500">
                        No public photo
                      </div>
                    )}
                    <span
                      className={`absolute right-2.5 top-2.5 inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-semibold shadow-sm ${getSeverityBadgeClasses(report.severity)}`}
                    >
                      {report.severity}
                    </span>
                  </div>

                  <div className="space-y-1.5 p-3.5">
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {report.category}
                    </p>
                    <h3 className="line-clamp-1 text-sm font-bold text-slate-900 dark:text-white">
                      {report.title}
                    </h3>
                    <p className="flex items-center gap-1 truncate text-xs text-slate-600 dark:text-slate-400">
                      <MapPin
                        className="h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400"
                        aria-hidden="true"
                      />
                      <span className="truncate">
                        {formatLocationLabel(
                          report.locality,
                          report.city,
                          report.state
                        )}
                      </span>
                    </p>
                    <div className="flex items-center justify-between pt-1.5 text-xs font-semibold text-teal-700 dark:text-teal-400">
                      <span>Inspect Report</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </div>
                  </div>
                </Link>
              ))}
        </div>
      </section>

      {/* SECTION 5 — Full-Bleed Solid Civic Navy Closing Band */}
      <section className="w-full space-y-5 bg-[#1E3A5F] px-5 py-10 text-white dark:bg-[#161e2e]">
        <div className="space-y-1">
          <h2 className="text-lg font-bold tracking-tight text-white">
            Zero Login. Anonymous Tracking.
          </h2>
          <p className="text-xs text-slate-300">
            Tap the 3D pass to see how verification works.
          </p>
        </div>

        <div className="civic-flip-scene">
          <div
            onClick={() => setPassFlipped((prev) => !prev)}
            className={`civic-flip-card min-h-[208px] cursor-pointer ${
              passFlipped ? 'is-flipped' : ''
            }`}
          >
            <div className="civic-flip-face civic-flip-front absolute inset-0 flex flex-col justify-between rounded-[20px] bg-white p-4 text-slate-900 shadow-lg">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Tracking Pass
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  <span>Verified &amp; Live</span>
                </span>
              </div>

              <div className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0 space-y-1">
                  <p className="text-[11px] font-medium text-slate-500">
                    Tracking ID
                  </p>
                  <p className="font-mono text-lg font-bold tracking-wider tabular-nums text-[#1E3A5F]">
                    {sampleTrackingId}
                  </p>
                  <p className="text-[11px] text-slate-600">
                    Zero sign-in · ~200m zone
                  </p>
                </div>
                <MobileQrMotif />
              </div>

              <div className="flex justify-end border-t border-slate-200 pt-2.5">
                <button
                  type="button"
                  aria-pressed={passFlipped}
                  onClick={(event) => {
                    event.stopPropagation();
                    setPassFlipped((prev) => !prev);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-teal-600 px-3 py-1 text-[11px] font-semibold text-white"
                >
                  <span>Tap to flip</span>
                  <RotateCw className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="civic-flip-face civic-flip-back absolute inset-0 flex flex-col justify-between rounded-[20px] border border-slate-700 bg-slate-900 p-4 text-white shadow-lg">
              <div className="flex items-center justify-between border-b border-slate-700 pb-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-teal-400">
                  Anonymous Loop
                </span>
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    setPassFlipped(false);
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-slate-800 px-2.5 py-1 text-[10px] font-semibold text-slate-200"
                >
                  <span>Flip</span>
                  <RotateCw className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>

              <ol className="grid grid-cols-2 gap-2 py-2">
                {MOBILE_LOOP_STEPS.map((label) => (
                  <li
                    key={label}
                    className="rounded-xl border border-slate-700/80 bg-slate-800/80 px-2.5 py-2 text-xs font-semibold text-slate-100"
                  >
                    {label}
                  </li>
                ))}
              </ol>

              <Link
                href="/track"
                onClick={(event) => event.stopPropagation()}
                tabIndex={passFlipped ? 0 : -1}
                className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-full bg-teal-600 px-4 text-xs font-semibold text-white"
              >
                <span>Track Any ID</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        <div className="space-y-2.5 pt-1">
          <Link
            href="/explore"
            className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-emerald-500 text-sm font-bold text-slate-950 shadow-sm transition-transform active:scale-[0.98]"
          >
            <span>Launch Explore Map</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/report"
            className="block text-center text-xs font-medium text-slate-200 hover:text-white"
          >
            Or submit a new civic report →
          </Link>
        </div>
      </section>
    </div>
  );
}
