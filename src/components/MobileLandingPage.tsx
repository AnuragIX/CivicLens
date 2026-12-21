'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Compass,
  MapPin,
  Plus,
  RotateCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { CivicButton } from '@/components/CivicButton';
import { PRIVACY_LAYERS } from '@/components/PrivacyStack3D';
import {
  formatLocationLabel,
  getSeverityBadgeClasses,
} from '@/lib/format';
import type { PublicCivicReport } from '@/lib/types';

const HeroMapStage3D = dynamic(
  () =>
    import('@/components/HeroMapStage3D').then((mod) => mod.HeroMapStage3D),
  {
    ssr: false,
    loading: () => (
      <div className="civic-neu-card civic-3d-plinth p-2">
        <div className="civic-map-grid flex h-[270px] items-center justify-center rounded-[22px] text-xs font-medium text-civic-subtle">
          Loading portrait 3D map…
        </div>
      </div>
    ),
  }
);

const MOBILE_LOOP_STEPS = [
  '1. Capture Photo',
  '2. Strip EXIF',
  '3. Human Gate',
  '4. Live Map',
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
      width="70"
      height="70"
      viewBox="0 0 13 13"
      aria-hidden="true"
      className="shrink-0 rounded-xl bg-white p-1.5 shadow-sm"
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
  const [privacyView, setPrivacyView] = useState<'exact' | 'public'>('public');
  const [openLayerId, setOpenLayerId] = useState<1 | 2 | 3 | null>(1);
  const [passFlipped, setPassFlipped] = useState(false);

  const isPublicMode = privacyView === 'public';

  return (
    <div className="space-y-9 px-4 pb-12 pt-1">
      {/* SECTION 1 — Visual-First Mobile Hero (Map Immediately Above the Fold) */}
      <section className="space-y-3.5">
        <div className="space-y-1.5">
          <h1 className="text-[1.5rem] font-bold leading-[1.12] tracking-tight text-civic-ink dark:text-slate-100 sm:text-[1.65rem]">
            <span className="block">Making Communities Visible.</span>
            <span className="block text-teal-700 dark:text-teal-400">
              Making Civic Issues Matter.
            </span>
          </h1>
          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
            Anonymous civic reporting with ~200m privacy zones.
          </p>
        </div>

        {/* Sleek side-by-side compact action row */}
        <div className="grid grid-cols-12 gap-2.5">
          <Link
            href="/explore"
            className="col-span-7 inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 active:scale-[0.99]"
          >
            <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Explore Map</span>
          </Link>
          <Link
            href="/report"
            className="civic-neu-card-sm col-span-5 inline-flex h-11 items-center justify-center gap-1.5 rounded-2xl px-3 text-sm font-semibold text-civic-ink transition-transform active:scale-[0.99] dark:text-slate-100"
          >
            <Plus className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <span>Report</span>
          </Link>
        </div>

        <div className="space-y-2.5">
          <HeroMapStage3D reports={reports} variant="mobile" />
          <p className="text-center text-[11px] font-medium text-slate-600 dark:text-slate-400">
            <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {loading ? '—' : reports.length}
            </span>{' '}
            verified ·{' '}
            <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {loading ? '—' : citiesCount}
            </span>{' '}
            {citiesCount === 1 ? 'locality' : 'localities'} · 0 accounts
          </p>
        </div>
      </section>

      {/* SECTION 2 — Interactive 3D "Privacy Dome" Touch Simulator + Full-Width Accordion */}
      <section className="space-y-3.5">
        <h2 className="text-xl font-bold tracking-tight text-civic-ink dark:text-slate-100">
          How Your Privacy Works
        </h2>

        {/* Sculpted 3D Clay Diorama Viewport */}
        <div className="civic-neu-card space-y-3 rounded-[24px] p-4">
          {/* Segmented thumb switch */}
          <div
            className="civic-neu-inset grid grid-cols-2 p-1"
            role="tablist"
            aria-label="Compare exact private pin vs generalized public dome"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!isPublicMode}
              onClick={() => setPrivacyView('exact')}
              className={`min-h-[38px] rounded-xl text-xs font-semibold transition-colors ${
                !isPublicMode
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              Exact (Private)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isPublicMode}
              onClick={() => setPrivacyView('public')}
              className={`min-h-[38px] rounded-xl text-xs font-semibold transition-colors ${
                isPublicMode
                  ? 'bg-teal-600 text-white shadow-sm'
                  : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              Public (~200m)
            </button>
          </div>

          {/* Centered isometric 3D CSS mini-neighborhood clay diorama */}
          <div className="civic-iso-cutaway-scene relative flex h-[175px] items-center justify-center overflow-hidden rounded-[18px] bg-[#dfe4ec] dark:bg-[#141925]">
            {/* Tilted solid clay block base */}
            <div
              style={{ transform: 'rotateX(56deg) rotateZ(-32deg)' }}
              className="civic-iso-cutaway-slab relative h-[132px] w-[178px] rounded-2xl border-2 border-slate-300/90 bg-[#e8ecf2] dark:border-slate-700 dark:bg-[#1f2737]"
            >
              {/* Solid intersecting streets */}
              <div className="absolute inset-x-0 top-1/2 h-4 -translate-y-1/2 bg-slate-400/55 dark:bg-slate-600/60" />
              <div className="absolute inset-y-0 left-1/2 w-4 -translate-x-1/2 bg-slate-400/55 dark:bg-slate-600/60" />

              {/* Mini clay blocks / neighborhood roofs */}
              <div className="absolute left-3 top-3 h-7 w-10 rounded-md bg-slate-300 shadow-[0_3px_0_#b6becb] dark:bg-slate-700 dark:shadow-[0_3px_0_#0d111a]" />
              <div className="absolute right-3 top-3 h-7 w-9 rounded-md bg-slate-300 shadow-[0_3px_0_#b6becb] dark:bg-slate-700 dark:shadow-[0_3px_0_#0d111a]" />
              <div className="absolute bottom-3 left-3 h-6 w-9 rounded-md bg-slate-300 shadow-[0_3px_0_#b6becb] dark:bg-slate-700 dark:shadow-[0_3px_0_#0d111a]" />
              <div className="absolute bottom-3 right-3 h-7 w-11 rounded-md bg-slate-300 shadow-[0_3px_0_#b6becb] dark:bg-slate-700 dark:shadow-[0_3px_0_#0d111a]" />

              {/* Shifted Public Zone marker */}
              <div
                className={`absolute left-[56%] top-[44%] h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed border-teal-600 bg-teal-500/25 transition-all duration-300 dark:border-teal-400 ${
                  isPublicMode ? 'scale-100 opacity-100' : 'scale-50 opacity-0'
                }`}
              />
            </div>

            {/* Translucent solid-teal 3D Privacy Dome shell */}
            <div
              className={`civic-dome-shell pointer-events-none absolute left-[52%] top-[42%] h-[92px] w-[124px] -translate-x-1/2 -translate-y-1/2 ${
                isPublicMode
                  ? 'translate-y-[-52%] scale-100 opacity-100'
                  : 'translate-y-[-25%] scale-50 opacity-0'
              }`}
              aria-hidden="true"
            />

            {/* Crimson Exact Doorstep Pin (retracts cleanly in Public mode) */}
            <div
              className={`pointer-events-none absolute left-[45%] top-[46%] flex -translate-x-1/2 flex-col items-center transition-all duration-300 ${
                isPublicMode
                  ? 'translate-y-1 scale-50 opacity-0'
                  : '-translate-y-7 scale-100 opacity-100'
              }`}
              aria-hidden={isPublicMode}
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-red-600 text-white shadow-md">
                <MapPin className="h-3.5 w-3.5" />
              </span>
              <span className="h-3 w-0.5 bg-red-600" />
            </div>

            {/* Status floating tags */}
            {isPublicMode ? (
              <div className="pointer-events-none absolute bottom-2.5 inset-x-2.5 flex flex-wrap items-center justify-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-semibold text-white shadow-sm">
                  <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                  <span>EXIF Stripped</span>
                </span>
                <span className="rounded-full bg-teal-600 px-2.5 py-0.5 text-[10px] font-semibold text-white shadow-sm">
                  ~200m Zone
                </span>
                <span className="rounded-full bg-[#1E3A5F] px-2.5 py-0.5 text-[10px] font-semibold text-white shadow-sm dark:bg-blue-600">
                  Human Verified
                </span>
              </div>
            ) : (
              <div className="pointer-events-none absolute bottom-2.5 inset-x-2.5 flex flex-wrap items-center justify-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-0.5 text-[10px] font-semibold text-white shadow-sm">
                  <MapPin className="h-3 w-3" aria-hidden="true" />
                  <span>Exact Pin · Moderator Only</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-0.5 text-[10px] font-semibold text-slate-950 shadow-sm">
                  <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                  <span>EXIF Exposed</span>
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Clean Single-Column 3-Step Accordion (ZERO truncated text) */}
        <div className="space-y-2.5">
          {PRIVACY_LAYERS.map((layer) => {
            const Icon = layer.icon;
            const isOpen = openLayerId === layer.id;
            return (
              <div
                key={layer.id}
                className={`civic-neu-card-sm overflow-hidden transition-colors ${
                  isOpen ? `ring-2 ${layer.accentRing}` : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => setOpenLayerId(isOpen ? null : layer.id)}
                  aria-expanded={isOpen}
                  className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-3 text-left"
                >
                  <span className="flex items-center gap-2.5">
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white ${layer.accentBg}`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="text-sm font-bold text-civic-ink dark:text-slate-100">
                      {layer.id}. {layer.title}
                    </span>
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-slate-600 transition-transform dark:text-slate-400 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {isOpen && (
                  <div className="space-y-2.5 border-t border-slate-400/25 px-4 pb-4 pt-3 dark:border-slate-600/35">
                    <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                      {layer.mechanism}
                    </p>
                    <div className="space-y-2">
                      <div className="civic-neu-inset px-3 py-2.5 text-xs">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                          Stays Private
                        </p>
                        <p className="mt-0.5 leading-relaxed text-civic-ink dark:text-slate-200">
                          {layer.staysPrivate}
                        </p>
                      </div>
                      <div className="civic-neu-inset px-3 py-2.5 text-xs ring-1 ring-emerald-500/25">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                          Goes Public
                        </p>
                        <p className="mt-0.5 leading-relaxed text-civic-ink dark:text-slate-200">
                          {layer.goesPublic}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION 3 — Photo-First Snap-Scroll Feed */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl font-bold tracking-tight text-civic-ink dark:text-slate-100">
            Live Near You
          </h2>
          <Link
            href="/explore"
            className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-300"
          >
            <span>View all ({loading ? '—' : reports.length})</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4 pb-3 pt-1">
          {loading
            ? [1, 2].map((n) => (
                <div
                  key={n}
                  className="civic-neu-card-sm h-64 w-[82vw] max-w-[310px] shrink-0 animate-pulse snap-center"
                />
              ))
            : reports.slice(0, 6).map((report) => (
                <Link
                  key={report.id}
                  href={`/issue/${encodeURIComponent(report.tracking_id)}`}
                  className="civic-neu-card-sm flex w-[82vw] max-w-[310px] shrink-0 snap-center flex-col overflow-hidden"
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
                      <div className="flex h-full items-center justify-center text-xs text-slate-600 dark:text-slate-400">
                        No public photo
                      </div>
                    )}
                    <span
                      className={`absolute right-2.5 top-2.5 inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-semibold shadow-sm ${getSeverityBadgeClasses(report.severity)}`}
                    >
                      {report.severity}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-3.5">
                    <div>
                      <h3 className="line-clamp-2 text-sm font-bold leading-snug text-civic-ink dark:text-slate-100">
                        {report.title}
                      </h3>
                      <p className="mt-1 flex items-center gap-1 truncate text-xs text-slate-600 dark:text-slate-400">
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
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-slate-400/25 pt-2.5 text-xs font-semibold text-teal-700 dark:border-slate-600/35 dark:text-teal-300">
                      <span>Inspect Report</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </div>
                  </div>
                </Link>
              ))}
        </div>
      </section>

      {/* SECTION 4 — Sculpted 180° Tap-to-Flip 3D Exhibition Pass */}
      <section className="space-y-3">
        <h2 className="text-xl font-bold tracking-tight text-civic-ink dark:text-slate-100">
          Zero Login. Track Any Code.
        </h2>

        <div className="civic-flip-scene pb-2">
          <div
            onClick={() => setPassFlipped((prev) => !prev)}
            className={`civic-flip-card min-h-[224px] cursor-pointer ${
              passFlipped ? 'is-flipped' : ''
            }`}
          >
            {/* Front */}
            <div className="civic-flip-face civic-flip-front civic-neu-card civic-3d-plinth absolute inset-0 flex flex-col justify-between p-5">
              <div className="flex items-center justify-between gap-2 border-b border-slate-400/30 pb-2.5 dark:border-slate-600/40">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  Exhibition Tracking Pass
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  <span>Verified &amp; Live</span>
                </span>
              </div>

              <div className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0 space-y-1">
                  <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                    Tracking ID
                  </p>
                  <p className="font-mono text-lg font-bold tracking-wider tabular-nums text-[#1E3A5F] dark:text-sky-300">
                    {sampleTrackingId}
                  </p>
                  <p className="text-[11px] text-slate-700 dark:text-slate-300">
                    EXIF Stripped · ~200m Zone
                  </p>
                </div>
                <MobileQrMotif />
              </div>

              <div className="flex items-center justify-end border-t border-slate-400/30 pt-2.5 dark:border-slate-600/40">
                <button
                  type="button"
                  aria-pressed={passFlipped}
                  onClick={(event) => {
                    event.stopPropagation();
                    setPassFlipped((prev) => !prev);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-teal-600 px-3 py-1.5 text-[11px] font-semibold text-white"
                >
                  <span>Tap card to flip</span>
                  <RotateCw className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Back */}
            <div className="civic-flip-face civic-flip-back civic-neu-card civic-3d-plinth absolute inset-0 flex flex-col justify-between p-5">
              <div className="flex items-center justify-between border-b border-slate-400/30 pb-2 dark:border-slate-600/40">
                <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-300">
                  Anonymous Civic Loop
                </span>
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    setPassFlipped(false);
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-1 text-[10px] font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-200"
                >
                  <span>Flip</span>
                  <RotateCw className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>

              <ol className="grid grid-cols-2 gap-2 py-2">
                {MOBILE_LOOP_STEPS.map((label) => (
                  <li
                    key={label}
                    className="civic-neu-inset px-2.5 py-2 text-xs font-semibold text-civic-ink dark:text-slate-100"
                  >
                    {label}
                  </li>
                ))}
              </ol>

              <Link
                href="/track"
                onClick={(event) => event.stopPropagation()}
                tabIndex={passFlipped ? 0 : -1}
                className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-full bg-[#1E3A5F] px-4 text-xs font-semibold text-white dark:bg-blue-600"
              >
                <span>Track Any ID</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 5 — Compact Solid Civic Navy Launchpad */}
      <section>
        <div className="space-y-3.5 rounded-[24px] bg-[#1E3A5F] p-5 text-white shadow-xl dark:bg-[#1d2536] dark:ring-1 dark:ring-slate-700/80">
          <h2 className="text-lg font-bold tracking-tight text-white">
            Ready to inspect verified issues?
          </h2>

          <CivicButton
            href="/explore"
            variant="emerald"
            size="lg"
            icon={Compass}
            filled
            className="w-full"
          >
            Launch Explore Map
          </CivicButton>

          <Link
            href="/report"
            className="block py-1 text-center text-xs font-semibold text-slate-200 underline underline-offset-4 hover:text-white"
          >
            Submit a Report
          </Link>
        </div>
      </section>
    </div>
  );
}
