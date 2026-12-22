'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  useEffect,
  useMemo,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Compass,
  MapPin,
  Plus,
  QrCode,
  RotateCw,
  ShieldCheck,
} from 'lucide-react';
import { CivicButton } from '@/components/CivicButton';
import { ExifXray3D } from '@/components/ExifXray3D';
import { MobileLandingPage } from '@/components/MobileLandingPage';
import { PrivacyStack3D } from '@/components/PrivacyStack3D';
import {
  formatLocationLabel,
  getCategoryAccent,
  getSeverityBadgeClasses,
} from '@/lib/format';
import { getPublicApprovedReports } from '@/lib/store';
import type { PublicCivicReport } from '@/lib/types';
import { useIsMobileViewport } from '@/lib/useIsMobileViewport';

const HeroMapStage3D = dynamic(
  () =>
    import('@/components/HeroMapStage3D').then((mod) => mod.HeroMapStage3D),
  {
    ssr: false,
    loading: () => (
      <div className="civic-neu-card civic-3d-plinth p-2.5 sm:p-3">
        <div className="civic-map-grid flex h-[410px] items-center justify-center rounded-[22px] text-xs font-medium text-civic-subtle sm:h-[450px] lg:h-[480px]">
          Loading interactive 3D preview map…
        </div>
      </div>
    ),
  }
);

const CIVIC_LOOP = [
  {
    step: '01',
    icon: Camera,
    title: 'Capture Evidence',
    description:
      'Snap a public infrastructure issue anonymously — no phone number, email, or login required.',
  },
  {
    step: '02',
    icon: ShieldCheck,
    title: 'Strip & Generalize',
    description:
      'EXIF metadata is erased inside your browser and pins expand to a ~200m neighborhood ring.',
  },
  {
    step: '03',
    icon: CheckCircle2,
    title: 'Human Verification',
    description:
      'Advisory AI flags spam while human moderators approve genuine reports and purge rejected photos.',
  },
  {
    step: '04',
    icon: QrCode,
    title: 'Public Awareness & QR',
    description:
      'Verified issues go live on the public map with scannable QR codes linking straight to the report.',
  },
] as const;

const RECEIPT_CHECKS = [
  '1. Photo EXIF Stripped',
  '2. Public Zone ~200m',
  '3. Human Moderator Approved',
  '4. Zero Accounts Stored',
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

function TrackingPass3D({ sampleId }: { sampleId: string }) {
  const [flipped, setFlipped] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [canTilt, setCanTilt] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const desktopMq = window.matchMedia('(min-width: 768px) and (pointer: fine)');
    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setCanTilt(desktopMq.matches && !motionMq.matches);
    sync();
    desktopMq.addEventListener('change', sync);
    motionMq.addEventListener('change', sync);
    return () => {
      desktopMq.removeEventListener('change', sync);
      motionMq.removeEventListener('change', sync);
    };
  }, []);

  const onMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!canTilt) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const nx = (event.clientX - rect.left) / rect.width - 0.5;
    const ny = (event.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-ny * 8).toFixed(2)),
      ry: Number((nx * 9).toFixed(2)),
    });
  };

  return (
    <div
      className="civic-3d-scene pb-3"
      onPointerMove={onMove}
      onPointerLeave={() => setTilt({ rx: 0, ry: 0 })}
    >
      <div
        className="civic-3d-stage mx-auto max-w-sm"
        style={
          canTilt
            ? { transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)` }
            : undefined
        }
      >
        <div className="civic-flip-scene">
          <div
            onClick={() => setFlipped((prev) => !prev)}
            className={`civic-flip-card min-h-[268px] cursor-pointer ${
              flipped ? 'is-flipped' : ''
            }`}
          >
            {/* Front Face */}
            <div className="civic-flip-face civic-flip-front civic-neu-card civic-3d-plinth absolute inset-0 flex flex-col justify-between p-6">
              <div className="flex items-center justify-between gap-2 border-b border-slate-400/30 pb-3 dark:border-slate-600/40">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  Anonymous Tracking Pass
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  <span>Verified &amp; Live</span>
                </span>
              </div>

              <div className="flex items-center justify-between gap-4 py-3">
                <div className="min-w-0 space-y-1">
                  <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                    Tracking ID
                  </p>
                  <p className="font-mono text-xl font-bold tracking-wider tabular-nums text-[#1E3A5F] dark:text-sky-300">
                    {sampleId}
                  </p>
                  <p className="text-[11px] text-slate-700 dark:text-slate-300">
                    Zero login · Public ~200m zone
                  </p>
                </div>
                <StylizedQrMotif />
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-slate-400/30 pt-3.5 dark:border-slate-600/40">
                <button
                  type="button"
                  aria-pressed={flipped}
                  onClick={(event) => {
                    event.stopPropagation();
                    setFlipped((prev) => !prev);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-teal-600/15 px-3 py-1.5 text-[11px] font-semibold text-teal-800 transition-colors hover:bg-teal-600 hover:text-white dark:bg-teal-400/15 dark:text-teal-300 dark:hover:bg-teal-600 dark:hover:text-white"
                >
                  <span>Click to Flip</span>
                  <RotateCw className="h-3 w-3" aria-hidden="true" />
                </button>
                <Link
                  href={`/track?id=${encodeURIComponent(sampleId)}`}
                  onClick={(event) => event.stopPropagation()}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E3A5F] hover:text-teal-700 dark:text-sky-300 dark:hover:text-teal-300"
                >
                  <span>Track Any ID</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>

            {/* Back Face — Live Verification Receipt */}
            <div className="civic-flip-face civic-flip-back civic-neu-card civic-3d-plinth absolute inset-0 flex flex-col justify-between p-6">
              <div className="flex items-center justify-between gap-2 border-b border-slate-400/30 pb-3 dark:border-slate-600/40">
                <span className="text-[11px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-300">
                  Verification Receipt
                </span>
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    setFlipped(false);
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-1 text-[10px] font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-200"
                >
                  <span>Flip Back</span>
                  <RotateCw className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>

              <ul className="space-y-2 py-2">
                {RECEIPT_CHECKS.map((line) => (
                  <li
                    key={line}
                    className="civic-neu-inset flex items-center gap-2 px-3 py-2 text-xs font-semibold text-civic-ink dark:text-slate-100"
                  >
                    <CheckCircle2
                      className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>

              <Link
                href={`/issue/${encodeURIComponent(sampleId)}`}
                onClick={(event) => event.stopPropagation()}
                tabIndex={flipped ? 0 : -1}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-full bg-[#1E3A5F] px-4 text-xs font-semibold text-white transition-colors hover:bg-slate-900 dark:bg-blue-600 dark:hover:bg-blue-700"
              >
                <span>Inspect Live Report</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function LandingPage() {
  const isMobile = useIsMobileViewport();
  const [reports, setReports] = useState<PublicCivicReport[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getPublicApprovedReports()
      .then((data) => {
        if (!active) return;
        setReports(data.filter((item) => item.status === 'APPROVED'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const citiesCount = useMemo(() => {
    const unique = new Set(
      reports.map((r) => r.city.trim().toLowerCase()).filter(Boolean)
    );
    return unique.size;
  }, [reports]);

  const previewReports = useMemo(() => reports.slice(0, 3), [reports]);
  const sampleTrackingId = previewReports[0]?.tracking_id ?? 'CL-2026-RN01';

  // Avoid flashing desktop markup on phones before viewport detection resolves
  if (isMobile === null) {
    return <div className="min-h-[80vh]" />;
  }

  // Mount dedicated native-app mobile 3D Landing Page exclusively below 768px
  if (isMobile === true) {
    return (
      <MobileLandingPage
        reports={reports}
        loading={loading}
        citiesCount={citiesCount}
        sampleTrackingId={sampleTrackingId}
      />
    );
  }

  const gridColsClass =
    previewReports.length === 1
      ? 'grid-cols-1'
      : previewReports.length === 2
        ? 'grid-cols-1 md:grid-cols-2'
        : 'grid-cols-1 md:grid-cols-3';

  return (
    <div className="pb-14 sm:pb-20">
      {/* SECTION 1 — Balanced Desktop Asymmetric 3D Hero (Strict 2-line headline) */}
      <section className="mx-auto max-w-7xl px-4 pb-8 pt-6 sm:px-6 sm:pb-12 sm:pt-10 lg:px-8 lg:pt-12">
        <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="space-y-5 lg:col-span-6">
            <h1 className="text-[2rem] font-bold leading-[1.1] tracking-tight text-civic-ink dark:text-slate-100 xl:text-[2.5rem]">
              <span className="block lg:whitespace-nowrap">
                Making Communities Visible.
              </span>
              <span className="block text-teal-700 dark:text-teal-400 lg:whitespace-nowrap">
                Making Civic Problems Matter.
              </span>
            </h1>

            <p className="max-w-lg text-sm leading-relaxed text-slate-700 dark:text-slate-300 sm:text-base">
              Report local infrastructure problems anonymously with EXIF-stripped
              evidence, generalized ~200m privacy zones, and mandatory human
              verification.
            </p>

            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <CivicButton
                href="/explore"
                variant="emerald"
                size="lg"
                icon={Compass}
                filled
                className="w-full sm:w-auto"
              >
                Explore Live Map
              </CivicButton>
              <CivicButton
                href="/report"
                variant="navy"
                size="lg"
                icon={Plus}
                className="w-full sm:w-auto"
              >
                Report a Problem
              </CivicButton>
            </div>

            <p className="pt-1 text-xs font-medium text-slate-600 dark:text-slate-400">
              <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {loading ? '—' : reports.length}
              </span>{' '}
              Verified {reports.length === 1 ? 'Issue' : 'Issues'} ·{' '}
              <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {loading ? '—' : citiesCount}
              </span>{' '}
              {citiesCount === 1 ? 'Locality' : 'Localities'} ·{' '}
              <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                0
              </span>{' '}
              Accounts Required
            </p>
          </div>

          <div className="lg:col-span-6">
            {isMobile === false ? (
              <HeroMapStage3D reports={reports} variant="desktop" />
            ) : (
              <div className="civic-neu-card civic-3d-plinth p-2.5 sm:p-3">
                <div className="civic-map-grid flex h-[410px] items-center justify-center rounded-[22px] text-xs font-medium text-civic-subtle sm:h-[450px] lg:h-[480px]">
                  Loading interactive 3D preview map…
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* SECTION 2 — True 3D Isometric Hardware Cutaway Privacy Stack */}
      <PrivacyStack3D />

      {/* SECTION 3 — Interactive 3D "EXIF X-Ray" Evidence Card */}
      <ExifXray3D sampleReport={previewReports[0] ?? null} />

      {/* SECTION 4 — Live Verified Reports Preview (Dynamic 1 / 2 / 3 Grid Balance) */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-civic-ink dark:text-slate-100 sm:text-3xl">
              Live From the Community
            </h2>
            <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
              Real human-verified issues published with generalized neighborhood coordinates.
            </p>
          </div>

          <Link
            href="/explore"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#1E3A5F] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-900 dark:bg-teal-600 dark:hover:bg-teal-700"
          >
            <span>Explore All ({loading ? '—' : reports.length})</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className={`mt-7 grid gap-6 ${loading ? 'grid-cols-1 md:grid-cols-3' : gridColsClass}`}>
          {loading
            ? [1, 2, 3].map((n) => (
                <div key={n} className="civic-neu-card h-80 animate-pulse" />
              ))
            : previewReports.length === 1
              ? (() => {
                  const report = previewReports[0]!;
                  const accent = getCategoryAccent(report.category);
                  const href = `/issue/${encodeURIComponent(report.tracking_id)}`;
                  return (
                    <Link
                      key={report.id}
                      href={href}
                      className="civic-neu-card group grid gap-6 p-5 transition-transform duration-200 hover:-translate-y-1 sm:p-6 md:grid-cols-2 md:items-center"
                    >
                      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[20px] bg-slate-200 dark:bg-slate-800">
                        {report.image_data ? (
                          <img
                            src={report.image_data}
                            alt={report.title}
                            loading="lazy"
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-xs text-slate-600 dark:text-slate-400">
                            No public photo attached
                          </div>
                        )}
                        <span
                          className={`absolute right-3 top-3 inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold shadow-sm ${getSeverityBadgeClasses(report.severity)}`}
                        >
                          {report.severity}
                        </span>
                      </div>

                      <div className="flex flex-col justify-between space-y-3">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-semibold ${accent.badgeClasses}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 shrink-0 rounded-full ${accent.dotClass}`}
                              aria-hidden="true"
                            />
                            <span>{report.category}</span>
                          </span>
                          <span className="font-mono font-semibold text-slate-600 dark:text-slate-400">
                            {report.tracking_id}
                          </span>
                        </div>

                        <h3 className="text-xl font-bold leading-snug text-civic-ink transition-colors group-hover:text-teal-700 dark:text-slate-100 dark:group-hover:text-teal-300">
                          {report.title}
                        </h3>

                        <p className="line-clamp-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                          {report.description}
                        </p>

                        <p className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300">
                          <MapPin
                            className="h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400"
                            aria-hidden="true"
                          />
                          <span>
                            {formatLocationLabel(
                              report.locality,
                              report.city,
                              report.state
                            )}
                          </span>
                        </p>

                        <div className="flex items-center justify-between border-t border-slate-400/30 pt-3 text-xs font-semibold text-teal-700 dark:border-slate-600/40 dark:text-teal-300">
                          <span>Inspect Verified Report</span>
                          <ArrowRight
                            className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1"
                            aria-hidden="true"
                          />
                        </div>
                      </div>
                    </Link>
                  );
                })()
              : previewReports.map((report) => {
                  const accent = getCategoryAccent(report.category);
                  const href = `/issue/${encodeURIComponent(report.tracking_id)}`;
                  return (
                    <Link
                      key={report.id}
                      href={href}
                      className="civic-neu-card group flex flex-col justify-between p-4 transition-transform duration-200 hover:-translate-y-1 sm:p-5"
                    >
                      <div>
                        <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[20px] bg-slate-200 dark:bg-slate-800">
                          {report.image_data ? (
                            <img
                              src={report.image_data}
                              alt={report.title}
                              loading="lazy"
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center text-xs text-slate-600 dark:text-slate-400">
                              No public photo attached
                            </div>
                          )}
                          <span
                            className={`absolute right-2.5 top-2.5 inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold shadow-sm ${getSeverityBadgeClasses(report.severity)}`}
                          >
                            {report.severity}
                          </span>
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2 text-[11px]">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-semibold ${accent.badgeClasses}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 shrink-0 rounded-full ${accent.dotClass}`}
                              aria-hidden="true"
                            />
                            <span>{report.category}</span>
                          </span>
                          <span className="font-mono font-semibold text-slate-600 dark:text-slate-400">
                            {report.tracking_id}
                          </span>
                        </div>

                        <h3 className="mt-2.5 line-clamp-2 text-base font-bold leading-snug text-civic-ink transition-colors group-hover:text-teal-700 dark:text-slate-100 dark:group-hover:text-teal-300">
                          {report.title}
                        </h3>

                        <p className="mt-1.5 flex items-center gap-1.5 truncate text-xs text-slate-700 dark:text-slate-300">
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

                      <div className="mt-4 flex items-center justify-between border-t border-slate-400/30 pt-3 text-xs font-semibold text-teal-700 dark:border-slate-600/40 dark:text-teal-300">
                        <span>Inspect Verified Report</span>
                        <ArrowRight
                          className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1"
                          aria-hidden="true"
                        />
                      </div>
                    </Link>
                  );
                })}
        </div>
      </section>

      {/* SECTION 5 — How It Works + 3D Tilting & Click-to-Flip Anonymous Tracking Pass */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h2 className="text-2xl font-bold tracking-tight text-civic-ink dark:text-slate-100 sm:text-3xl">
              From Street Photo to Verified Civic Action
            </h2>
            <p className="mt-1.5 text-sm text-slate-700 dark:text-slate-300">
              Four calm, transparent safeguards protect citizens at every step.
            </p>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {CIVIC_LOOP.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.step} className="civic-neu-card-sm p-5">
                    <div className="flex items-center justify-between">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600/15 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="font-mono text-xs font-bold tabular-nums text-[#1E3A5F] dark:text-sky-300">
                        {item.step}
                      </span>
                    </div>
                    <h3 className="mt-3.5 text-sm font-bold text-civic-ink dark:text-slate-100">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                      {item.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5">
            <TrackingPass3D sampleId={sampleTrackingId} />
          </div>
        </div>
      </section>

      {/* SECTION 6 — Solid Civic Navy Launchpad Banner */}
      <section className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
        <div className="civic-3d-plinth rounded-[30px] bg-[#1E3A5F] p-8 text-white dark:bg-[#1d2536] dark:ring-1 dark:ring-slate-700/80 sm:p-10">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Explore Verified Civic Issues Near You.
              </h2>
              <p className="text-sm leading-relaxed text-slate-200 sm:text-base">
                Inspect live neighborhood maps, confirm issues affecting your area,
                or submit an anonymous report in under a minute.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap lg:shrink-0">
              <CivicButton
                href="/explore"
                variant="emerald"
                size="lg"
                icon={Compass}
                filled
                className="w-full sm:w-auto"
              >
                Launch Explore Map
              </CivicButton>
              <Link
                href="/report"
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border-2 border-white/40 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:border-white hover:bg-white/10 sm:w-auto"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Submit a Report</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
