'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  ChevronsLeftRight,
  Play,
  Plus,
  RotateCw,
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
      <div className="flex h-full w-full items-center justify-center text-xs font-medium text-slate-500 dark:text-slate-400">
        Loading 3D city…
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
      <div className="civic-map-grid flex h-[270px] w-full items-center justify-center border-y border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
        Loading live atlas…
      </div>
    ),
  }
);

const STAGE_CONTROLS: ReadonlyArray<{
  id: 1 | 2 | 3;
  label: string;
  caption: string;
}> = [
  {
    id: 1,
    label: 'EXIF',
    caption: 'Canvas re-encoding strips GPS, camera, and timestamp tags locally.',
  },
  {
    id: 2,
    label: '~200m',
    caption: 'Exact pin stays private — public map shows a shifted ~200m zone.',
  },
  {
    id: 3,
    label: 'Gate',
    caption: 'AI flags spam; a human moderator approves or purges evidence.',
  },
];

const BIG_PROOFS = [
  {
    metric: '0 B',
    metricClass: 'text-emerald-600 dark:text-emerald-400',
    title: 'EXIF Metadata Uploaded',
    sub: 'Stripped locally on Canvas before upload.',
  },
  {
    metric: '~200m',
    metricClass: 'text-teal-700 dark:text-teal-400',
    title: 'Public Privacy Zone',
    sub: 'Exact doorstep pin stays moderator-only.',
  },
  {
    metric: '100%',
    metricClass: 'text-slate-950 dark:text-white',
    title: 'Human Gate Verified',
    sub: 'AI flags spam; rejected evidence purges.',
  },
] as const;

function TicketQrMotif() {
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

interface MobileShowcaseLandingProps {
  reports: PublicCivicReport[];
  loading: boolean;
  verifiedCount: number;
  cityCount: number;
  activeLayer: 1 | 2 | 3;
  simulating: boolean;
  onSelectStage: (stageId: 1 | 2 | 3) => void;
  onSimulate: () => void;
}

export function MobileShowcaseLanding({
  reports,
  loading,
  verifiedCount,
  cityCount,
  activeLayer,
  simulating,
  onSelectStage,
  onSimulate,
}: MobileShowcaseLandingProps) {
  const [splitPercent, setSplitPercent] = useState(52);
  const [passFlipped, setPassFlipped] = useState(false);
  const curtainRef = useRef<HTMLDivElement | null>(null);
  const draggingCurtainRef = useRef(false);

  const samplePhotoReport = reports.find((r) => Boolean(r.image_data)) ?? null;
  const ledgerReports = reports.slice(0, 4);
  const sampleTrackingId = reports[0]?.tracking_id ?? 'CL-2026-RN01';
  const activeStage =
    STAGE_CONTROLS.find((stage) => stage.id === activeLayer) ??
    STAGE_CONTROLS[1]!;

  const updateSplitFromClientX = (clientX: number) => {
    const el = curtainRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const raw = ((clientX - rect.left) / rect.width) * 100;
    const clamped = Math.max(5, Math.min(95, Math.round(raw)));
    setSplitPercent(clamped);
  };

  const handleCurtainPointerDown = (
    event: ReactPointerEvent<HTMLDivElement>
  ) => {
    draggingCurtainRef.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    updateSplitFromClientX(event.clientX);
  };

  const handleCurtainPointerMove = (
    event: ReactPointerEvent<HTMLDivElement>
  ) => {
    if (!draggingCurtainRef.current) return;
    updateSplitFromClientX(event.clientX);
  };

  const handleCurtainPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingCurtainRef.current) return;
    draggingCurtainRef.current = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  return (
    <div className="w-full bg-white text-slate-900 dark:bg-[#111620] dark:text-slate-50">
      {/* SECTION 1 — Centered Hardware-Poster Hero on Pure White */}
      <section className="w-full bg-white pb-8 pt-4 dark:bg-[#111620]">
        <div className="px-5 text-center">
          <h1 className="text-[2.35rem] font-bold leading-[0.95] tracking-[-0.04em] text-slate-950 dark:text-white min-[390px]:text-[2.6rem]">
            <span className="block">Report the street.</span>
            <span className="block">Protect the citizen.</span>
          </h1>

          <p className="mt-2.5 text-xs font-medium tabular-nums text-slate-500 dark:text-slate-400">
            {loading ? '—' : verifiedCount} verified ·{' '}
            {loading ? '—' : cityCount}{' '}
            {cityCount === 1 ? 'locality' : 'localities'} · 0 accounts
          </p>
        </div>

        {/* Borderless Full-Width 3D Stage directly on pure white / dark canvas */}
        <div className="relative mt-1 h-[330px] w-full min-[390px]:h-[350px]">
          <CivicDioramaThree
            mode="hero-mobile-pure"
            activeLayer={activeLayer}
            simulating={simulating}
          />
        </div>

        <p className="-mt-2 mb-3 text-center text-[11px] text-slate-400 dark:text-slate-500">
          Drag city to spin 360°
        </p>

        {/* Minimalist Flush Controller */}
        <div className="px-5">
          <div className="flex items-center justify-between gap-2 border-y border-slate-200 py-2.5 dark:border-slate-800">
            <div
              role="tablist"
              aria-label="Inspect 3D privacy layer"
              className="flex items-center gap-1"
            >
              {STAGE_CONTROLS.map((stage) => {
                const active = activeLayer === stage.id;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => onSelectStage(stage.id)}
                    className={`min-h-[32px] rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#132238] text-white dark:bg-white dark:text-slate-950'
                        : 'text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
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
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-transform active:scale-95 disabled:opacity-70"
            >
              <Play className="h-3 w-3 fill-current" aria-hidden="true" />
              <span>{simulating ? 'Running' : 'Simulate'}</span>
            </button>
          </div>

          <p className="pt-2.5 text-center text-xs text-slate-600 dark:text-slate-400">
            {activeStage.caption}
          </p>
        </div>
      </section>

      {/* SECTION 2 — Touch-Draggable EXIF Wipe Curtain + Big-Number Proof */}
      <section className="w-full space-y-8 bg-[#f4f6f9] px-5 py-12 dark:bg-[#161d2b]">
        <h2 className="text-2xl font-bold leading-[1.08] tracking-tight text-slate-950 dark:text-white">
          Slide to strip hidden phone metadata.
        </h2>

        {/* Interactive Before/After Curtain */}
        <div
          ref={curtainRef}
          onPointerDown={handleCurtainPointerDown}
          onPointerMove={handleCurtainPointerMove}
          onPointerUp={handleCurtainPointerUp}
          onPointerCancel={handleCurtainPointerUp}
          className="relative aspect-[4/3] w-full touch-none select-none overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 dark:border-slate-800"
        >
          {/* Base Layer (Right — Scrubbed Clean) */}
          {samplePhotoReport?.image_data ? (
            <img
              src={samplePhotoReport.image_data}
              alt={samplePhotoReport.title}
              draggable={false}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center px-6 text-center text-xs text-slate-300">
              Verified field photo preview loads here.
            </div>
          )}

          <div className="pointer-events-none absolute right-3 top-3">
            <span className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2 py-1 font-mono text-[10px] font-semibold text-white">
              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
              <span>EXIF Purged · 0 B</span>
            </span>
          </div>

          {/* Clipped Overlay Layer (Left — Raw Phone Photo) */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{ clipPath: `inset(0 ${100 - splitPercent}% 0 0)` }}
          >
            {samplePhotoReport?.image_data && (
              <img
                src={samplePhotoReport.image_data}
                alt=""
                aria-hidden="true"
                draggable={false}
                className="h-full w-full object-cover"
              />
            )}
            <div
              className="absolute inset-0 bg-slate-950/40"
              aria-hidden="true"
            />
            <div className="absolute inset-0 flex flex-col justify-between p-3">
              <span className="w-fit rounded bg-[#DC2626] px-2 py-1 font-mono text-[10px] font-semibold text-white">
                GPS · 26.433°N, 91.621°E
              </span>
              <div className="flex flex-col items-start gap-1.5">
                <span className="rounded bg-[#DC2626] px-2 py-1 font-mono text-[10px] font-semibold text-white">
                  DEVICE · Phone Camera
                </span>
                <span className="rounded bg-[#DC2626] px-2 py-1 font-mono text-[10px] font-semibold text-white">
                  TIME · Timestamp
                </span>
              </div>
            </div>
          </div>

          {/* Vertical Divider Line + Circular Drag Handle */}
          <div
            className="pointer-events-none absolute inset-y-0 z-10 w-0.5 -translate-x-1/2 bg-white"
            style={{ left: `${splitPercent}%` }}
            aria-hidden="true"
          >
            <span className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-slate-950 shadow-md">
              <ChevronsLeftRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>

          {/* Accessible Keyboard Range Control */}
          <input
            type="range"
            min={5}
            max={95}
            value={splitPercent}
            onChange={(event) => setSplitPercent(Number(event.target.value))}
            aria-label="Slide to compare raw phone photo metadata with EXIF-stripped photo"
            className="sr-only"
          />
        </div>

        {/* Big-Number Editorial Proof Strip */}
        <div className="divide-y divide-slate-200 border-y border-slate-200 dark:divide-slate-800 dark:border-slate-800">
          {BIG_PROOFS.map((proof) => (
            <div key={proof.title} className="flex items-center gap-4 py-4">
              <span
                className={`w-24 shrink-0 text-2xl font-bold tabular-nums ${proof.metricClass}`}
              >
                {proof.metric}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-950 dark:text-white">
                  {proof.title}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {proof.sub}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 3 — Edge-to-Edge Live Atlas */}
      <section className="w-full space-y-5 bg-white py-12 dark:bg-[#111620]">
        <div className="flex items-baseline justify-between px-5">
          <h2 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            Live Verified Atlas
          </h2>
          <Link
            href="/explore"
            className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-400"
          >
            <span>Explore all</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <HeroMapStage3D
          reports={reports}
          variant="atlas"
          className="h-[270px]"
          frameClassName="border-y border-slate-200 dark:border-slate-800"
        />

        {loading ? (
          <p className="px-5 text-xs text-slate-600 dark:text-slate-400">
            Loading verified reports…
          </p>
        ) : (
          <div className="divide-y divide-slate-200 px-5 dark:divide-slate-800">
            {ledgerReports.map((report) => (
              <Link
                key={report.id}
                href={`/issue/${encodeURIComponent(report.tracking_id)}`}
                className="flex items-center gap-3.5 py-3.5 transition-colors active:bg-slate-50 dark:active:bg-slate-900/50"
              >
                <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-slate-200 dark:bg-slate-800">
                  {report.image_data ? (
                    <img
                      src={report.image_data}
                      alt={report.title}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[10px] text-slate-500">
                      —
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="truncate text-sm font-semibold text-slate-950 dark:text-white">
                    {report.title}
                  </p>
                  <p className="truncate text-xs text-slate-600 dark:text-slate-400">
                    {formatLocationLabel(
                      report.locality,
                      report.city,
                      report.state
                    )}{' '}
                    · {report.severity}
                  </p>
                </div>

                <ArrowUpRight
                  className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400"
                  aria-hidden="true"
                />
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* SECTION 4 — Solid Civic Navy Ticket Band */}
      <section className="w-full space-y-6 bg-[#132238] px-5 pb-28 pt-12 text-white dark:bg-[#0d1422]">
        <h2 className="text-3xl font-bold leading-[1.02] tracking-tight text-white">
          <span className="block">No accounts.</span>
          <span className="block">Just a tracking code.</span>
        </h2>

        {/* Perforated Tap-to-Flip 3D Exhibition Pass */}
        <div className="civic-flip-scene">
          <div
            onClick={() => setPassFlipped((prev) => !prev)}
            className={`civic-flip-card min-h-[200px] cursor-pointer ${
              passFlipped ? 'is-flipped' : ''
            }`}
          >
            {/* Front Face */}
            <div className="civic-flip-face civic-flip-front absolute inset-0 flex flex-col justify-between overflow-hidden rounded-2xl bg-white p-5 text-slate-950">
              {/* Ticket Notch Cutouts */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -left-2.5 top-1/2 h-5 w-5 -translate-y-1/2 rounded-full bg-[#132238] dark:bg-[#0d1422]"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-2.5 top-1/2 h-5 w-5 -translate-y-1/2 rounded-full bg-[#132238] dark:bg-[#0d1422]"
              />

              <div className="flex items-center justify-between gap-2 pb-2">
                <div className="min-w-0 space-y-1">
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
                    <span
                      className="h-2 w-2 rounded-full bg-emerald-600"
                      aria-hidden="true"
                    />
                    <span>Verified &amp; Live</span>
                  </p>
                  <p className="font-mono text-xl font-bold tracking-tight tabular-nums text-slate-950">
                    {sampleTrackingId}
                  </p>
                </div>
                <TicketQrMotif />
              </div>

              <div className="border-t border-dashed border-slate-300 pt-3">
                <button
                  type="button"
                  aria-pressed={passFlipped}
                  onClick={(event) => {
                    event.stopPropagation();
                    setPassFlipped(true);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800"
                >
                  <span>Tap to flip</span>
                  <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Back Face */}
            <div className="civic-flip-face civic-flip-back absolute inset-0 flex flex-col justify-between overflow-hidden rounded-2xl border border-white/15 bg-[#1a2c47] p-5 text-white">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -left-2.5 top-1/2 h-5 w-5 -translate-y-1/2 rounded-full bg-[#132238] dark:bg-[#0d1422]"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-2.5 top-1/2 h-5 w-5 -translate-y-1/2 rounded-full bg-[#132238] dark:bg-[#0d1422]"
              />

              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-teal-300">
                  Verification Receipt
                </span>
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    setPassFlipped(false);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-200"
                >
                  <span>Flip back</span>
                  <RotateCw className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>

              <p className="py-2 text-xs font-semibold leading-relaxed text-slate-100">
                EXIF Scrubbed · ~200m Zone · Human Approved · 0 Accounts
              </p>

              <div className="border-t border-dashed border-white/25 pt-3">
                <Link
                  href="/track"
                  onClick={(event) => event.stopPropagation()}
                  tabIndex={passFlipped ? 0 : -1}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400"
                >
                  <span>Track Any Code</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FLOATING STICKY THUMB DOCK */}
      <div className="fixed inset-x-4 bottom-4 z-40 mx-auto max-w-md md:hidden">
        <div className="flex items-center gap-2 rounded-full border border-white/15 bg-[#132238]/95 p-1.5 shadow-xl dark:bg-slate-900/95">
          <Link
            href="/explore"
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-emerald-500 text-sm font-bold text-slate-950 transition-transform active:scale-[0.98]"
          >
            <span>Explore Live Map</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/report"
            className="flex h-11 items-center justify-center gap-1.5 rounded-full bg-white/15 px-4 text-sm font-semibold text-white transition-transform active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Report</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
