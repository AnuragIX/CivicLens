'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  RotateCw,
  ShieldCheck,
} from 'lucide-react';
import { MobileShowcaseLanding } from '@/components/MobileShowcaseLanding';
import { formatLocationLabel } from '@/lib/format';
import { getPublicApprovedReports } from '@/lib/store';
import type { PublicCivicReport } from '@/lib/types';
import { useIsMobileViewport } from '@/lib/useIsMobileViewport';

const CivicDioramaThree = dynamic(
  () =>
    import('@/components/CivicDioramaThree').then(
      (mod) => mod.CivicDioramaThree
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center text-xs font-medium text-slate-600 dark:text-slate-400">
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
      <div className="civic-map-grid flex h-[340px] w-full items-center justify-center rounded-xl border border-slate-200 text-xs font-medium text-slate-600 dark:border-slate-800 dark:text-slate-400 sm:h-[440px]">
        Loading live atlas map…
      </div>
    ),
  }
);

const DIORAMA_STAGES: ReadonlyArray<{
  id: 1 | 2 | 3;
  label: string;
  caption: string;
}> = [
  {
    id: 1,
    label: 'EXIF Strip',
    caption:
      'Canvas JPEG re-encoding strips hidden GPS, camera & time metadata locally.',
  },
  {
    id: 2,
    label: '~200m Shield',
    caption:
      'Exact pin stays moderator-only; public map displays a shifted ~200m zone.',
  },
  {
    id: 3,
    label: 'Human Gate',
    caption:
      'Gemini flags spam; a human moderator approves or permanently purges evidence.',
  },
];

const PROOF_ITEMS = [
  {
    title: 'Local Canvas EXIF Scrub',
    body: 'Every uploaded photo is redrawn pixel-by-pixel on an HTML5 Canvas inside your browser so GPS and device tags never leave your phone.',
  },
  {
    title: '~200m Public Coordinate Zone',
    body: 'Exact coordinates are encrypted to moderators only. The public map offsets each pin by 90–160 meters inside a neighborhood zone.',
  },
  {
    title: 'AI Pre-Screen & Human Purge Gate',
    body: 'Gemini Vision flags blurry or suspicious uploads as advisory signals. Nothing publishes without human review, and rejected evidence is permanently purged.',
  },
] as const;

const CLOSING_FLOW = [
  { label: 'Photograph', sub: 'Capture issue' },
  { label: 'Scrub & Offset', sub: 'EXIF + ~200m' },
  { label: 'Human Review', sub: 'Verify or purge' },
  { label: 'Live Map & QR', sub: 'Public awareness' },
] as const;

const RECEIPT_ITEMS = [
  'EXIF Scrubbed',
  '~200m Zone',
  'Human Approved',
  '0 Accounts',
] as const;

function StylizedQrMotif() {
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
      width="84"
      height="84"
      viewBox="0 0 13 13"
      aria-hidden="true"
      className="shrink-0 rounded-lg border border-slate-200 bg-white p-1.5"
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

export function LandingPage() {
  const isMobile = useIsMobileViewport();
  const [reports, setReports] = useState<PublicCivicReport[]>([]);
  const [loading, setLoading] = useState(true);

  const [activeLayer, setActiveLayer] = useState<1 | 2 | 3>(2);
  const [simulating, setSimulating] = useState(false);
  const [exifMode, setExifMode] = useState<'raw' | 'clean'>('raw');
  const [passFlipped, setPassFlipped] = useState(false);

  const simTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    const timers = simTimersRef.current;
    return () => {
      for (const timer of timers) clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const list = await getPublicApprovedReports();
        if (active) setReports(list);
      } catch {
        // Store handles offline/cloud fallbacks safely
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();

    const onUpdate = () => {
      void load();
    };
    window.addEventListener('civiclens:reports-updated', onUpdate);
    window.addEventListener('storage', onUpdate);

    return () => {
      active = false;
      window.removeEventListener('civiclens:reports-updated', onUpdate);
      window.removeEventListener('storage', onUpdate);
    };
  }, []);

  const verifiedCount = reports.length;
  const cityCount = useMemo(
    () => new Set(reports.map((r) => r.city.trim().toLowerCase())).size,
    [reports]
  );
  const ledgerReports = useMemo(() => reports.slice(0, 4), [reports]);
  const samplePhotoReport = useMemo(
    () => reports.find((r) => Boolean(r.image_data)) ?? null,
    [reports]
  );
  const sampleTrackingId = reports[0]?.tracking_id ?? 'CL-2026-RN01';
  const activeStage =
    DIORAMA_STAGES.find((stage) => stage.id === activeLayer) ??
    DIORAMA_STAGES[1]!;

  const handleSelectStage = (stageId: 1 | 2 | 3) => {
    for (const timer of simTimersRef.current) clearTimeout(timer);
    simTimersRef.current = [];
    setSimulating(false);
    setActiveLayer(stageId);
  };

  const handleSimulate = () => {
    if (simulating) return;
    for (const timer of simTimersRef.current) clearTimeout(timer);
    simTimersRef.current = [];

    setSimulating(true);
    setActiveLayer(1);

    const t1 = setTimeout(() => setActiveLayer(2), 1400);
    const t2 = setTimeout(() => setActiveLayer(3), 2800);
    const t3 = setTimeout(() => {
      setSimulating(false);
      simTimersRef.current = [];
    }, 4400);

    simTimersRef.current = [t1, t2, t3];
  };

  if (isMobile === null) {
    return <div className="min-h-[85vh] bg-white dark:bg-[#111620]" />;
  }

  if (isMobile) {
    return (
      <MobileShowcaseLanding
        reports={reports}
        loading={loading}
        verifiedCount={verifiedCount}
        cityCount={cityCount}
        activeLayer={activeLayer}
        simulating={simulating}
        onSelectStage={handleSelectStage}
        onSimulate={handleSimulate}
      />
    );
  }

  return (
    <div className="w-full bg-white text-slate-900 dark:bg-[#111620] dark:text-slate-50">
      {/* SECTION 1 — Monumental Editorial Hero + Widescreen 3D Architectural Stage */}
      <section className="w-full bg-white dark:bg-[#111620]">
        <div className="mx-auto max-w-[1360px] px-5 pb-5 pt-3 sm:px-8 sm:pb-8 sm:pt-10 lg:px-12">
          <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12 lg:items-end lg:gap-8">
            <div className="lg:col-span-7">
              <h1 className="text-[2.5rem] font-bold leading-[0.96] tracking-[-0.04em] text-slate-950 dark:text-white sm:text-[3.4rem] sm:leading-[0.98] sm:tracking-[-0.035em] lg:text-[4.25rem] xl:text-[4.75rem]">
                <span className="block">Report the street.</span>
                <span className="block">Protect the citizen.</span>
              </h1>
            </div>

            <div className="space-y-3 sm:space-y-4 lg:col-span-5 lg:pb-1.5">
              <p className="text-[13px] font-medium tabular-nums text-slate-600 dark:text-slate-400 sm:hidden">
                EXIF-stripped · ~200m privacy zones ·{' '}
                {loading ? '—' : verifiedCount} verified
              </p>

              <p className="hidden max-w-md text-[17px] leading-[1.5] text-slate-800 dark:text-slate-200 sm:block">
                Anonymous civic reporting with on-device EXIF stripping, ~200m
                privacy zones, and mandatory human verification.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <Link
                  href="/explore"
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-emerald-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 sm:h-12 sm:px-6"
                >
                  <span>Explore Live Map</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/report"
                  className="text-sm font-semibold text-slate-900 underline decoration-slate-400 underline-offset-4 transition-colors hover:decoration-teal-600 dark:text-white dark:decoration-slate-500 dark:hover:decoration-teal-400"
                >
                  Submit a Report
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width Widescreen 3D Architectural Stage */}
        <div className="mx-auto max-w-[1360px] pb-12 sm:px-8 sm:pb-16 lg:px-12">
          <div className="w-full overflow-hidden border-y border-slate-200/90 bg-[#eef2f6] dark:border-slate-800 dark:bg-[#182030] sm:rounded-2xl sm:border">
            <div className="relative h-[255px] w-full sm:h-[400px] lg:h-[480px]">
              <CivicDioramaThree
                mode="hero-wide"
                activeLayer={activeLayer}
                simulating={simulating}
              />

              <span className="pointer-events-none absolute left-4 top-3 text-[11px] font-medium text-slate-600 dark:text-slate-400 sm:top-3.5 sm:text-xs">
                <span className="sm:hidden">Drag to orbit 3D</span>
                <span className="hidden sm:inline">
                  Interactive 3D Diorama · Drag to orbit
                </span>
              </span>

              <span className="pointer-events-none absolute right-4 top-3 text-[11px] font-medium tabular-nums text-slate-600 dark:text-slate-400 sm:hidden">
                {loading ? '—' : verifiedCount} live · 0 accounts
              </span>

              <span className="pointer-events-none absolute right-4 top-3.5 hidden text-xs font-medium tabular-nums text-slate-600 dark:text-slate-400 sm:block">
                {loading ? '—' : verifiedCount} verified{' '}
                {verifiedCount === 1 ? 'issue' : 'issues'} ·{' '}
                {loading ? '—' : cityCount}{' '}
                {cityCount === 1 ? 'locality' : 'localities'} · 0 accounts
              </span>
            </div>

            {/* Flush Integrated Bottom Architectural Control Bar */}
            <div className="flex flex-col gap-3 border-t border-slate-200/90 bg-white/95 px-3 py-2.5 dark:border-slate-800 dark:bg-[#141b28] sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-3">
              <p className="hidden text-[13px] leading-snug text-slate-700 dark:text-slate-300 sm:block">
                {activeStage.caption}
              </p>

              <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-start">
                <div
                  role="tablist"
                  aria-label="Inspect 3D privacy stage"
                  className="inline-flex items-center rounded-lg bg-slate-100 p-1 dark:bg-slate-800/90"
                >
                  {DIORAMA_STAGES.map((stage) => {
                    const active = activeLayer === stage.id;
                    const shortLabel =
                      stage.id === 1
                        ? 'EXIF'
                        : stage.id === 2
                          ? '~200m'
                          : 'Gate';
                    return (
                      <button
                        key={stage.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => handleSelectStage(stage.id)}
                        className={`min-h-[30px] whitespace-nowrap rounded-md px-2.5 text-[11px] font-semibold transition-colors sm:px-3 sm:text-xs ${
                          active
                            ? 'bg-white text-slate-950 shadow-sm dark:bg-slate-950 dark:text-white'
                            : 'text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
                        }`}
                      >
                        <span className="sm:hidden">{shortLabel}</span>
                        <span className="hidden sm:inline">{stage.label}</span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={handleSimulate}
                  disabled={simulating}
                  className="inline-flex h-8 shrink-0 items-center rounded-lg bg-teal-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-teal-700 disabled:opacity-70"
                >
                  {simulating ? 'Running…' : 'Simulate'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2 — Real Evidence & EXIF X-Ray Split */}
      <section className="w-full bg-[#f4f6f9] py-12 dark:bg-[#161d2b] sm:py-24">
        <div className="mx-auto grid max-w-[1360px] grid-cols-1 items-center gap-8 px-5 sm:gap-10 sm:px-8 lg:grid-cols-12 lg:gap-14 lg:px-12">
          {/* Left Real Civic Photo Frame */}
          <div className="lg:col-span-6">
            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-900 dark:border-slate-800 sm:aspect-[4/3]">
              {samplePhotoReport?.image_data ? (
                <img
                  src={samplePhotoReport.image_data}
                  alt={samplePhotoReport.title}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center px-6 text-center text-sm text-slate-300">
                  Live verified field photo loads here once reports are available.
                </div>
              )}

              {exifMode === 'raw' ? (
                <>
                  <div
                    className="pointer-events-none absolute inset-0 bg-slate-950/35"
                    aria-hidden="true"
                  />
                  <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-4 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <span className="rounded bg-[#DC2626] px-2.5 py-1 font-mono text-[11px] font-semibold text-white">
                        GPS · 26.433°N, 91.621°E
                      </span>
                      <span className="rounded bg-[#DC2626] px-2.5 py-1 font-mono text-[11px] font-semibold text-white">
                        TIME · Capture Timestamp
                      </span>
                    </div>
                    <div className="flex justify-start">
                      <span className="rounded bg-[#DC2626] px-2.5 py-1 font-mono text-[11px] font-semibold text-white">
                        DEVICE · Smartphone Camera
                      </span>
                    </div>
                  </div>
                </>
              ) : (
                <div className="pointer-events-none absolute bottom-4 left-4">
                  <span className="inline-flex items-center gap-1.5 rounded bg-emerald-600 px-3 py-1.5 font-mono text-xs font-semibold text-white">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>EXIF Purged · 0 Bytes Metadata</span>
                  </span>
                </div>
              )}
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <div
                role="tablist"
                aria-label="Compare raw phone photo vs EXIF-cleaned photo"
                className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-800"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={exifMode === 'raw'}
                  onClick={() => setExifMode('raw')}
                  className={`min-h-[32px] rounded-md px-3 text-xs font-semibold transition-colors ${
                    exifMode === 'raw'
                      ? 'bg-[#DC2626] text-white'
                      : 'text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  Raw Phone Photo
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={exifMode === 'clean'}
                  onClick={() => setExifMode('clean')}
                  className={`min-h-[32px] rounded-md px-3 text-xs font-semibold transition-colors ${
                    exifMode === 'clean'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  After CivicLens
                </button>
              </div>

              <span className="text-xs text-slate-600 dark:text-slate-400">
                Live field photo · EXIF metadata scrubbed before upload
              </span>
            </div>
          </div>

          {/* Right Editorial Proof List */}
          <div className="space-y-6 lg:col-span-6">
            <h2 className="text-2xl font-bold leading-[1.08] tracking-tight text-slate-950 dark:text-white sm:text-4xl">
              Your phone leaks your doorstep. CivicLens erases it first.
            </h2>

            <div className="space-y-5 pt-2">
              {PROOF_ITEMS.map((item) => (
                <div
                  key={item.title}
                  className="border-t border-slate-300/80 pt-4 first:border-t-0 first:pt-0 dark:border-slate-700/80"
                >
                  <h3 className="text-base font-bold text-slate-950 dark:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-800 dark:text-slate-300 sm:text-[15px]">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3 — Live Verified Atlas */}
      <section className="w-full bg-white py-12 dark:bg-[#111620] sm:py-24">
        <div className="mx-auto max-w-[1360px] space-y-8 px-5 sm:px-8 lg:px-12">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-4xl">
                Live Verified Atlas
              </h2>
              <p className="mt-2 text-sm text-slate-800 dark:text-slate-200 sm:text-base">
                Real community reports currently active on the public map.
              </p>
            </div>

            <Link
              href="/explore"
              className="inline-flex h-11 items-center gap-2 self-start rounded-full bg-[#1E3A5F] px-5 text-sm font-semibold text-white transition-colors hover:bg-slate-900 dark:bg-teal-600 dark:hover:bg-teal-500 sm:self-auto"
            >
              <span>Open Full Explore Map</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
            {/* Left Clean Atlas Map */}
            <div className="lg:col-span-7">
              <HeroMapStage3D
                reports={reports}
                variant="atlas"
                className="h-[250px] sm:h-[440px]"
              />
            </div>

            {/* Right Editorial Verified Ledger */}
            <div className="lg:col-span-5">
              {loading ? (
                <div className="border-y border-slate-200 py-10 text-sm text-slate-600 dark:border-slate-800 dark:text-slate-400">
                  Loading verified reports…
                </div>
              ) : ledgerReports.length === 0 ? (
                <div className="border-y border-slate-200 py-10 text-sm text-slate-600 dark:border-slate-800 dark:text-slate-400">
                  No verified reports published yet.
                </div>
              ) : (
                <div className="divide-y divide-slate-200 border-y border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                  {ledgerReports.map((report) => (
                    <Link
                      key={report.id}
                      href={`/issue/${encodeURIComponent(report.tracking_id)}`}
                      className="group -mx-2 flex items-center gap-4 rounded-lg px-2 py-4 transition-colors hover:bg-slate-50 dark:hover:bg-slate-900/50"
                    >
                      <div className="h-16 w-20 shrink-0 overflow-hidden rounded-lg bg-slate-200 dark:bg-slate-800">
                        {report.image_data ? (
                          <img
                            src={report.image_data}
                            alt={report.title}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[10px] font-medium text-slate-500">
                            No photo
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="truncate text-[15px] font-semibold text-slate-950 transition-colors group-hover:text-teal-700 dark:text-white dark:group-hover:text-teal-400">
                          {report.title}
                        </p>
                        <p className="truncate text-xs text-slate-600 dark:text-slate-400">
                          {formatLocationLabel(
                            report.locality,
                            report.city,
                            report.state
                          )}
                        </p>
                        <p className="truncate text-xs text-slate-600 dark:text-slate-400">
                          {report.category} · {report.severity} priority
                        </p>
                      </div>

                      <ArrowUpRight
                        className="h-4 w-4 shrink-0 text-slate-500 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-teal-700 dark:text-slate-400 dark:group-hover:text-teal-400"
                        aria-hidden="true"
                      />
                    </Link>
                  ))}
                </div>
              )}

              <Link
                href="/explore"
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-800 transition-colors hover:text-teal-700 dark:text-slate-200 dark:hover:text-teal-400"
              >
                <span>
                  View all {loading ? '—' : verifiedCount} verified{' '}
                  {verifiedCount === 1 ? 'report' : 'reports'} on Explore
                </span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4 — Full-Bleed Solid Civic Navy Closing Band */}
      <section className="w-full bg-[#132238] py-12 text-white dark:bg-[#0d1422] sm:py-24">
        <div className="mx-auto grid max-w-[1360px] grid-cols-1 items-center gap-10 px-5 sm:px-8 lg:grid-cols-12 lg:gap-12 lg:px-12">
          <div className="space-y-6 lg:col-span-7">
            <h2 className="text-2xl font-bold leading-[1.04] tracking-tight text-white sm:text-5xl">
              No accounts. No logins. Just a tracking code.
            </h2>

            <p className="max-w-xl text-base leading-relaxed text-slate-300">
              Every submission receives an anonymous Tracking ID and links
              directly to QR-coded civic markers — zero personal data stored.
            </p>

            <div className="grid grid-cols-2 gap-4 pt-2 text-sm sm:grid-cols-4">
              {CLOSING_FLOW.map((step) => (
                <div
                  key={step.label}
                  className="border-t border-white/20 pt-2.5"
                >
                  <p className="font-semibold text-white">{step.label}</p>
                  <p className="mt-0.5 text-xs text-slate-300">{step.sub}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                href="/explore"
                className="inline-flex h-12 items-center gap-2 rounded-full bg-emerald-500 px-7 text-sm font-bold text-slate-950 transition-colors hover:bg-emerald-400"
              >
                <span>Launch Explore Map</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/track"
                className="inline-flex h-12 items-center gap-2 rounded-full border border-white/25 px-6 text-sm font-semibold text-white transition-colors hover:bg-white/10"
              >
                <span>Track a Code</span>
              </Link>
            </div>
          </div>

          {/* Right Click/Tap-to-Flip 3D Anonymous Tracking Pass */}
          <div className="lg:col-span-5">
            <div className="civic-flip-scene mx-auto w-full max-w-md">
              <div
                onClick={() => setPassFlipped((prev) => !prev)}
                className={`civic-flip-card min-h-[248px] cursor-pointer ${
                  passFlipped ? 'is-flipped' : ''
                }`}
              >
                {/* Front Face */}
                <div className="civic-flip-face civic-flip-front absolute inset-0 flex flex-col justify-between rounded-2xl bg-white p-6 text-slate-950">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                      Anonymous Tracking Pass
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      <span>Verified &amp; Live</span>
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-4 py-3">
                    <div className="min-w-0 space-y-1">
                      <p className="text-xs font-medium text-slate-600">
                        Tracking ID
                      </p>
                      <p className="font-mono text-2xl font-bold tracking-tight tabular-nums text-slate-950">
                        {sampleTrackingId}
                      </p>
                      <p className="text-xs text-slate-600">
                        Public ~200m zone · No PII
                      </p>
                    </div>
                    <StylizedQrMotif />
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-200 pt-3">
                    <button
                      type="button"
                      aria-pressed={passFlipped}
                      onClick={(event) => {
                        event.stopPropagation();
                        setPassFlipped(true);
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 hover:text-teal-700"
                    >
                      <span>Click to flip</span>
                      <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <span className="font-mono text-[11px] text-slate-500">
                      QR-Ready
                    </span>
                  </div>
                </div>

                {/* Back Face */}
                <div className="civic-flip-face civic-flip-back absolute inset-0 flex flex-col justify-between rounded-2xl border border-white/15 bg-[#1a2c47] p-6 text-white">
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
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-200 hover:text-white"
                    >
                      <span>Flip back</span>
                      <RotateCw className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>

                  <ul className="grid grid-cols-2 gap-2.5 py-2">
                    {RECEIPT_ITEMS.map((item) => (
                      <li
                        key={item}
                        className="flex items-center gap-2 rounded-lg border border-white/15 bg-[#132238] px-3 py-2 text-xs font-semibold text-white"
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
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-emerald-500 px-4 text-xs font-bold text-slate-950 transition-colors hover:bg-emerald-400"
                  >
                    <span>Inspect Live Report</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
