'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  MapPin,
  Plus,
  RotateCw,
} from 'lucide-react';
import { CivicButton } from '@/components/CivicButton';
import {
  PRIVACY_LAYERS,
  PrivacyProofStrip,
} from '@/components/PrivacyStack3D';
import {
  formatLocationLabel,
  getCategoryAccent,
  getSeverityBadgeClasses,
} from '@/lib/format';
import type { PublicCivicReport } from '@/lib/types';

const HeroMapStage3D = dynamic(
  () =>
    import('@/components/HeroMapStage3D').then((mod) => mod.HeroMapStage3D),
  {
    ssr: false,
    loading: () => (
      <div className="civic-neu-card p-2">
        <div className="civic-map-grid flex h-[280px] items-center justify-center rounded-[22px] text-xs font-medium text-civic-subtle">
          Loading portrait 3D map…
        </div>
      </div>
    ),
  }
);

const MOBILE_LOOP_STEPS = [
  '1. Capture Photo',
  '2. Strip EXIF & Offset',
  '3. Human Moderator Gate',
  '4. Live Map & QR',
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
      width="74"
      height="74"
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
  const [deckIndex, setDeckIndex] = useState(0);
  const [passFlipped, setPassFlipped] = useState(false);

  const cycleNextLayer = () => {
    setDeckIndex((prev) => (prev + 1) % PRIVACY_LAYERS.length);
  };

  return (
    <div className="space-y-10 px-3.5 pb-12 pt-2">
      {/* SECTION 1 — Mobile App Hero + Unobstructed Portrait 3D Map */}
      <section className="space-y-4">
        <div className="space-y-2.5">
          <h1 className="text-[1.75rem] font-bold leading-[1.12] tracking-tight text-civic-ink dark:text-slate-100">
            <span className="block">Making Communities Visible.</span>
            <span className="block text-teal-700 dark:text-teal-400">
              Making Civic Problems Matter.
            </span>
          </h1>

          <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            Report civic issues anonymously with EXIF-stripped evidence and
            generalized ~200m privacy zones.
          </p>

          <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
            <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {loading ? '—' : reports.length}
            </span>{' '}
            Verified {reports.length === 1 ? 'Issue' : 'Issues'} ·{' '}
            <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {loading ? '—' : citiesCount}
            </span>{' '}
            {citiesCount === 1 ? 'Locality' : 'Localities'} · Zero Accounts
          </p>
        </div>

        <div className="flex flex-col gap-2.5">
          <CivicButton
            href="/explore"
            variant="emerald"
            size="lg"
            icon={Compass}
            filled
            className="w-full"
          >
            Explore Live Map
          </CivicButton>
          <CivicButton
            href="/report"
            variant="navy"
            size="md"
            icon={Plus}
            className="w-full"
          >
            Report a Problem
          </CivicButton>
        </div>

        <div className="pt-1">
          <HeroMapStage3D reports={reports} variant="mobile" />
        </div>
      </section>

      {/* SECTION 2 — Touch-Native 3D Stacked Card Deck ("Privacy in 3 Layers") */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-2">
          <h2 className="text-xl font-bold tracking-tight text-civic-ink dark:text-slate-100">
            Privacy in 3 Layers
          </h2>
          <button
            type="button"
            onClick={cycleNextLayer}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-[#1E3A5F] px-3 text-[11px] font-semibold text-white dark:bg-teal-600"
          >
            <span>Next Layer</span>
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </button>
        </div>

        <div
          className="grid grid-cols-3 gap-2"
          role="tablist"
          aria-label="Privacy layers"
        >
          {PRIVACY_LAYERS.map((layer, idx) => {
            const active = deckIndex === idx;
            return (
              <button
                key={layer.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setDeckIndex(idx)}
                className={`min-h-[38px] rounded-full px-2 text-xs font-semibold transition-colors ${
                  active
                    ? `${layer.accentBg} text-white shadow-sm`
                    : 'civic-neu-pill text-slate-700 dark:text-slate-200'
                }`}
              >
                {layer.shortTab}
              </button>
            );
          })}
        </div>

        <div className="civic-mobile-deck-scene relative min-h-[296px] pt-1">
          {PRIVACY_LAYERS.map((layer, idx) => {
            const Icon = layer.icon;
            const depth =
              (idx - deckIndex + PRIVACY_LAYERS.length) % PRIVACY_LAYERS.length;
            const translateY = depth * 14;
            const scale = 1 - depth * 0.05;
            const zIndex = 30 - depth * 10;
            const isFront = depth === 0;

            return (
              <div
                key={layer.id}
                style={{
                  transform: `translate3d(0, ${translateY}px, ${-depth * 20}px) scale(${scale})`,
                  zIndex,
                  opacity: depth === 2 ? 0.84 : 1,
                }}
                onClick={isFront ? cycleNextLayer : () => setDeckIndex(idx)}
                className={`civic-mobile-deck-card absolute inset-x-0 top-0 cursor-pointer rounded-[24px] border-2 bg-[#e8ecf2] p-4 dark:bg-[#1f2737] ${
                  isFront
                    ? layer.accentBorder
                    : 'border-slate-300/80 dark:border-slate-600/80'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white ${layer.accentBg}`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p
                      className={`font-mono text-[10px] font-bold uppercase tracking-wide ${layer.accentText}`}
                    >
                      {layer.tag}
                    </p>
                    <h3 className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                      {layer.title}
                    </h3>
                  </div>
                </div>

                <p className="mt-2.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  {layer.mechanism}
                </p>

                <PrivacyProofStrip layer={layer} />

                <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
                  <div className="civic-neu-inset p-2.5">
                    <p className="font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                      Stays Private
                    </p>
                    <p className="mt-0.5 line-clamp-2 leading-snug text-civic-ink dark:text-slate-200">
                      {layer.staysPrivate}
                    </p>
                  </div>
                  <div className="civic-neu-inset p-2.5 ring-1 ring-emerald-500/25">
                    <p className="font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                      Goes Public
                    </p>
                    <p className="mt-0.5 line-clamp-2 leading-snug text-civic-ink dark:text-slate-200">
                      {layer.goesPublic}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION 3 — Horizontal Snap-Scroll Live Issue Carousel */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl font-bold tracking-tight text-civic-ink dark:text-slate-100">
            Live Near You
          </h2>
          <Link
            href="/explore"
            className="inline-flex min-h-[36px] items-center gap-1 rounded-full bg-[#1E3A5F] px-3 text-xs font-semibold text-white dark:bg-teal-600"
          >
            <span>See All ({loading ? '—' : reports.length})</span>
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        </div>

        <div className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto px-1 pb-4 pt-1">
          {loading
            ? [1, 2].map((n) => (
                <div
                  key={n}
                  className="civic-neu-card-sm h-64 w-[84vw] max-w-[320px] shrink-0 animate-pulse snap-center"
                />
              ))
            : reports.slice(0, 6).map((report) => {
                const accent = getCategoryAccent(report.category);
                return (
                  <Link
                    key={report.id}
                    href={`/issue/${encodeURIComponent(report.tracking_id)}`}
                    className="civic-neu-card-sm flex w-[84vw] max-w-[320px] shrink-0 snap-center flex-col justify-between p-3.5"
                  >
                    <div>
                      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[16px] bg-slate-200 dark:bg-slate-800">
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
                          className={`absolute right-2 top-2 inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold shadow-sm ${getSeverityBadgeClasses(report.severity)}`}
                        >
                          {report.severity}
                        </span>
                      </div>

                      <span
                        className={`mt-2.5 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${accent.badgeClasses}`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${accent.dotClass}`}
                          aria-hidden="true"
                        />
                        <span>{report.category}</span>
                      </span>

                      <h3 className="mt-2 line-clamp-2 text-sm font-bold leading-snug text-civic-ink dark:text-slate-100">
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

                    <div className="mt-3 flex items-center justify-between border-t border-slate-400/30 pt-2.5 text-xs font-semibold text-teal-700 dark:border-slate-600/40 dark:text-teal-300">
                      <span>Inspect</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </div>
                  </Link>
                );
              })}
        </div>
      </section>

      {/* SECTION 4 — Interactive 180° Tap-to-Flip 3D Anonymous Tracking Pass */}
      <section className="space-y-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-civic-ink dark:text-slate-100">
            Zero Login. Track Any Report.
          </h2>
          <p className="mt-0.5 text-xs text-slate-700 dark:text-slate-300">
            Tap the 3D pass to inspect how anonymous verification works.
          </p>
        </div>

        <div className="civic-flip-scene">
          <div
            onClick={() => setPassFlipped((prev) => !prev)}
            className={`civic-flip-card min-h-[246px] cursor-pointer ${
              passFlipped ? 'is-flipped' : ''
            }`}
          >
            {/* Front Face */}
            <div className="civic-flip-face civic-flip-front civic-neu-card absolute inset-0 flex flex-col justify-between p-5">
              <div className="flex items-center justify-between gap-2 border-b border-slate-400/30 pb-3 dark:border-slate-600/40">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  Anonymous Tracking Pass
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  <span>Verified &amp; Live</span>
                </span>
              </div>

              <div className="flex items-center justify-between gap-3 py-3">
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

              <div className="flex items-center justify-end border-t border-slate-400/30 pt-3 dark:border-slate-600/40">
                <button
                  type="button"
                  aria-pressed={passFlipped}
                  onClick={(event) => {
                    event.stopPropagation();
                    setPassFlipped((prev) => !prev);
                  }}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-teal-600 px-3 text-[11px] font-semibold text-white"
                >
                  <span>Tap to Flip</span>
                  <RotateCw className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Back Face (rotateY 180deg) */}
            <div className="civic-flip-face civic-flip-back civic-neu-card absolute inset-0 flex flex-col justify-between p-5">
              <div className="flex items-center justify-between gap-2 border-b border-slate-400/30 pb-2.5 dark:border-slate-600/40">
                <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-300">
                  4-Step Civic Loop
                </span>
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    setPassFlipped(false);
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-1 text-[10px] font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-200"
                >
                  <span>Flip Back</span>
                  <RotateCw className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>

              <ol className="space-y-2 py-2">
                {MOBILE_LOOP_STEPS.map((label) => (
                  <li
                    key={label}
                    className="civic-neu-inset px-3 py-1.5 text-xs font-semibold text-civic-ink dark:text-slate-100"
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

      {/* SECTION 5 — Thumb-Zone Solid Civic Navy Launchpad Banner */}
      <section>
        <div className="space-y-4 rounded-[26px] bg-[#1E3A5F] p-6 text-white shadow-xl dark:bg-[#1d2536] dark:ring-1 dark:ring-slate-700/80">
          <div className="space-y-1.5">
            <h2 className="text-xl font-bold leading-snug tracking-tight text-white">
              Explore Verified Issues Near You.
            </h2>
            <p className="text-xs leading-relaxed text-slate-200">
              Browse live generalized maps or file an anonymous civic report in
              under a minute.
            </p>
          </div>

          <div className="flex flex-col gap-2.5">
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
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-white/40 text-xs font-semibold text-white transition-colors hover:bg-white/10"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Submit a Report</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
