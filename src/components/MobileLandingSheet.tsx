'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Plus,
  RotateCw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { formatLocationLabel } from '@/lib/format';
import type { PublicCivicReport } from '@/lib/types';

const CivicDioramaThree = dynamic(
  () =>
    import('@/components/CivicDioramaThree').then(
      (mod) => mod.CivicDioramaThree
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center text-xs font-medium text-slate-600 dark:text-slate-400">
        Loading 3D model…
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
      <div className="civic-map-grid flex h-[210px] w-full items-center justify-center rounded-xl border border-slate-200 text-xs font-medium text-slate-600 dark:border-slate-800 dark:text-slate-400">
        Loading map preview…
      </div>
    ),
  }
);

const MOBILE_STAGES: ReadonlyArray<{ id: 1 | 2 | 3; label: string }> = [
  { id: 1, label: 'EXIF' },
  { id: 2, label: '~200m' },
  { id: 3, label: 'Gate' },
];

const RECEIPT_ITEMS = [
  'EXIF Scrubbed',
  '~200m Zone',
  'Human Approved',
  '0 Accounts',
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
      className="shrink-0 rounded-lg border border-slate-200 bg-white p-1"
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

interface MobileLandingSheetProps {
  reports: PublicCivicReport[];
  loading: boolean;
  verifiedCount: number;
  cityCount: number;
  activeLayer: 1 | 2 | 3;
  simulating: boolean;
  onSelectStage: (stageId: 1 | 2 | 3) => void;
  onSimulate: () => void;
  shouldMount3D: boolean;
}

export function MobileLandingSheet({
  reports,
  loading,
  verifiedCount,
  cityCount,
  activeLayer,
  simulating,
  onSelectStage,
  onSimulate,
  shouldMount3D,
}: MobileLandingSheetProps) {
  const [exifMode, setExifMode] = useState<'raw' | 'clean'>('raw');
  const [passFlipped, setPassFlipped] = useState(false);

  const samplePhotoReport = reports.find((r) => Boolean(r.image_data)) ?? null;
  const topReport = reports[0] ?? null;
  const sampleTrackingId = topReport?.tracking_id ?? 'CL-2026-RN01';

  return (
    <div className="w-full bg-white text-slate-900 dark:bg-[#151922] dark:text-slate-50">
      {/* Edge-to-edge 3D Hero */}
      <section className="relative flex h-[44svh] min-h-[300px] max-h-[390px] w-full flex-col bg-[#eef2f6] dark:bg-[#182030]">
        <div className="relative min-h-0 w-full flex-1">
          {shouldMount3D ? (
            <CivicDioramaThree
              mode="hero-wide"
              activeLayer={activeLayer}
              simulating={simulating}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs font-medium text-slate-600 dark:text-slate-400">
              Loading 3D model…
            </div>
          )}

          <span className="pointer-events-none absolute left-4 top-3 text-[11px] font-medium text-slate-600 dark:text-slate-400">
            Drag to orbit 3D
          </span>
        </div>

        {/* Compact floating bottom control strip safely above the overlapping sheet */}
        <div className="relative z-10 flex items-center justify-center px-3 pb-7 pt-1">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/95 p-1 shadow-sm dark:border-slate-700 dark:bg-[#141b28]">
            <div
              role="tablist"
              aria-label="Inspect mobile 3D privacy layer"
              className="inline-flex items-center rounded-full bg-slate-100 p-0.5 dark:bg-slate-800"
            >
              {MOBILE_STAGES.map((stage) => {
                const active = activeLayer === stage.id;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => onSelectStage(stage.id)}
                    className={`min-h-[30px] whitespace-nowrap rounded-full px-3 text-[11px] font-semibold transition-colors ${
                      active
                        ? 'bg-white text-slate-950 shadow-sm dark:bg-slate-950 dark:text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {stage.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onSimulate}
              disabled={simulating}
              className="inline-flex min-h-[30px] items-center rounded-full bg-teal-600 px-3 text-[11px] font-semibold text-white transition-colors hover:bg-teal-700 disabled:opacity-70"
            >
              {simulating ? 'Running' : 'Simulate'}
            </button>
          </div>
        </div>
      </section>

      {/* Overlapping Sheet Header */}
      <section className="relative z-20 -mt-5 rounded-t-3xl bg-white px-5 pb-5 pt-6 dark:bg-[#151922]">
        <h1 className="text-[2rem] font-bold leading-[1.02] tracking-[-0.03em] text-slate-950 dark:text-white">
          <span className="block">Report the street.</span>
          <span className="block">Protect the citizen.</span>
        </h1>

        <div className="mt-5 space-y-2.5">
          <Link
            href="/explore"
            className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-emerald-600 px-6 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
          >
            <span>Explore Live Map</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>

          <div className="grid grid-cols-2 gap-2.5">
            <Link
              href="/report"
              className="flex h-11 items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-[#f4f6f9] text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Report</span>
            </Link>
            <Link
              href="/track"
              className="flex h-11 items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-[#f4f6f9] text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span>Track</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Horizontal Snap Deck */}
      <section aria-label="Interactive privacy highlights" className="bg-white pb-6 dark:bg-[#151922]">
        <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-1 no-scrollbar">
          {/* Card 1: Real-photo EXIF X-Ray Toggle */}
          <article className="flex w-[84vw] max-w-[330px] shrink-0 snap-center flex-col justify-between rounded-2xl border border-slate-200 bg-[#f4f6f9] p-4 dark:border-slate-800 dark:bg-[#1c2433]">
            <div>
              <div className="relative h-[196px] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-900 dark:border-slate-700">
                {samplePhotoReport?.image_data ? (
                  <img
                    src={samplePhotoReport.image_data}
                    alt={samplePhotoReport.title}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center px-4 text-center text-xs text-slate-300">
                    Field photo preview loads here.
                  </div>
                )}

                {exifMode === 'raw' ? (
                  <>
                    <div
                      className="pointer-events-none absolute inset-0 bg-slate-950/35"
                      aria-hidden="true"
                    />
                    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3">
                      <span className="w-fit rounded bg-[#DC2626] px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                        GPS · 26.433°N, 91.621°E
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        <span className="rounded bg-[#DC2626] px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                          DEVICE
                        </span>
                        <span className="rounded bg-[#DC2626] px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                          TIME
                        </span>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="pointer-events-none absolute bottom-3 left-3">
                    <span className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 font-mono text-[10px] font-semibold text-white">
                      <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                      <span>EXIF Purged · 0B</span>
                    </span>
                  </div>
                )}
              </div>

              <h2 className="mt-3 text-base font-bold text-slate-950 dark:text-white">
                On-device EXIF scrub
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                Canvas re-encoding removes GPS and camera tags before upload.
              </p>
            </div>

            <div className="mt-3 inline-flex w-fit items-center rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
              <button
                type="button"
                aria-pressed={exifMode === 'raw'}
                onClick={() => setExifMode('raw')}
                className={`min-h-[30px] rounded-md px-3 text-xs font-semibold transition-colors ${
                  exifMode === 'raw'
                    ? 'bg-[#DC2626] text-white'
                    : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                Raw
              </button>
              <button
                type="button"
                aria-pressed={exifMode === 'clean'}
                onClick={() => setExifMode('clean')}
                className={`min-h-[30px] rounded-md px-3 text-xs font-semibold transition-colors ${
                  exifMode === 'clean'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                Clean
              </button>
            </div>
          </article>

          {/* Card 2: Compact Live MapLibre Atlas Preview */}
          <article className="flex w-[84vw] max-w-[330px] shrink-0 snap-center flex-col justify-between rounded-2xl border border-slate-200 bg-[#f4f6f9] p-4 dark:border-slate-800 dark:bg-[#1c2433]">
            <div>
              {shouldMount3D ? (
                <HeroMapStage3D
                  reports={reports}
                  variant="atlas"
                  className="h-[210px]"
                />
              ) : (
                <div className="civic-map-grid flex h-[210px] w-full items-center justify-center rounded-xl border border-slate-200 text-xs font-medium text-slate-600 dark:border-slate-700 dark:text-slate-400">
                  Loading map preview…
                </div>
              )}

              <h2 className="mt-3 text-base font-bold text-slate-950 dark:text-white">
                ~200m live atlas
              </h2>
            </div>

            {topReport ? (
              <Link
                href={`/issue/${encodeURIComponent(topReport.tracking_id)}`}
                className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left transition-colors hover:border-teal-500 dark:border-slate-700 dark:bg-slate-900"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-slate-950 dark:text-white">
                    {topReport.title}
                  </p>
                  <p className="truncate text-[11px] text-slate-600 dark:text-slate-400">
                    {formatLocationLabel(
                      topReport.locality,
                      topReport.city,
                      topReport.state
                    )}
                  </p>
                </div>
                <ArrowUpRight
                  className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400"
                  aria-hidden="true"
                />
              </Link>
            ) : (
              <Link
                href="/explore"
                className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-400"
              >
                <span>Open Full Map</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            )}
          </article>

          {/* Card 3: Tap-to-Flip Anonymous Tracking Pass */}
          <article className="flex w-[84vw] max-w-[330px] shrink-0 snap-center flex-col justify-between rounded-2xl border border-slate-200 bg-[#f4f6f9] p-4 dark:border-slate-800 dark:bg-[#1c2433]">
            <div className="civic-flip-scene">
              <div
                onClick={() => setPassFlipped((prev) => !prev)}
                className={`civic-flip-card min-h-[244px] cursor-pointer ${
                  passFlipped ? 'is-flipped' : ''
                }`}
              >
                {/* Front Face */}
                <div className="civic-flip-face civic-flip-front absolute inset-0 flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 text-slate-950 dark:border-slate-700 dark:bg-slate-900 dark:text-white">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                      Tracking Pass
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      <span>Verified</span>
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3 py-2">
                    <div className="min-w-0 space-y-1">
                      <p className="font-mono text-lg font-bold tracking-tight tabular-nums text-slate-950 dark:text-white">
                        {sampleTrackingId}
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400">
                        ~200m zone · No PII
                      </p>
                    </div>
                    <MobileQrMotif />
                  </div>

                  <button
                    type="button"
                    aria-pressed={passFlipped}
                    onClick={(event) => {
                      event.stopPropagation();
                      setPassFlipped(true);
                    }}
                    className="inline-flex min-h-[30px] w-fit items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200"
                  >
                    <span>Tap to flip</span>
                    <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                {/* Back Face */}
                <div className="civic-flip-face civic-flip-back absolute inset-0 flex flex-col justify-between rounded-xl bg-[#132238] p-4 text-white">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-teal-300">
                      Privacy Receipt
                    </span>
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        setPassFlipped(false);
                      }}
                      className="inline-flex min-h-[28px] items-center gap-1 text-[11px] font-semibold text-slate-200"
                    >
                      <span>Flip back</span>
                      <RotateCw className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>

                  <ul className="space-y-1.5 py-2">
                    {RECEIPT_ITEMS.map((item) => (
                      <li
                        key={item}
                        className="flex items-center gap-2 text-xs font-semibold text-white"
                      >
                        <CheckCircle2
                          className="h-3.5 w-3.5 shrink-0 text-emerald-400"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>

                  <Link
                    href={`/issue/${encodeURIComponent(sampleTrackingId)}`}
                    onClick={(event) => event.stopPropagation()}
                    tabIndex={passFlipped ? 0 : -1}
                    className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-full bg-emerald-500 text-xs font-bold text-slate-950"
                  >
                    <span>Inspect Report</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>

            <Link
              href="/explore"
              className="mt-3 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-[#1E3A5F] text-xs font-semibold text-white transition-colors hover:bg-slate-900 dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              <span>Open Full Map</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </article>
        </div>
      </section>

      {/* Minimal Bottom Navy Strip */}
      <section className="flex flex-col gap-3 bg-[#132238] px-5 py-5 text-white">
        <p className="text-xs font-medium tabular-nums text-slate-200">
          <span className="font-mono font-bold text-white">
            {loading ? '—' : verifiedCount}
          </span>{' '}
          verified ·{' '}
          <span className="font-mono font-bold text-white">
            {loading ? '—' : cityCount}
          </span>{' '}
          {cityCount === 1 ? 'locality' : 'localities'} · 0 accounts
        </p>

        <Link
          href="/explore"
          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-emerald-500 px-6 text-sm font-bold text-slate-950 transition-colors hover:bg-emerald-400"
        >
          <span>Launch Explore Map</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </section>
    </div>
  );
}
