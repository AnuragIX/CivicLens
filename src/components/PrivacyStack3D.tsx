'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  EyeOff,
  Layers,
  MapPin,
  Play,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

export interface PrivacyLayerSpec {
  id: 1 | 2 | 3;
  numLabel: string;
  tag: string;
  shortLabel: string;
  title: string;
  icon: typeof EyeOff;
  accentBg: string;
  accentDot: string;
  accentText: string;
  accentBorder: string;
  accentRing: string;
  mechanism: string;
  staysPrivate: string;
  goesPublic: string;
  proofRemoved?: readonly string[];
  proofResult?: string;
  proofSteps?: readonly string[];
}

export const PRIVACY_LAYERS: readonly PrivacyLayerSpec[] = [
  {
    id: 1,
    numLabel: '01 · EXIF Stripper',
    tag: 'Layer 1',
    shortLabel: 'Canvas JPEG re-encode',
    title: 'On-Device EXIF Stripper',
    icon: EyeOff,
    accentBg: 'bg-teal-600',
    accentDot: 'bg-teal-500',
    accentText: 'text-teal-700 dark:text-teal-300',
    accentBorder: 'border-teal-600 dark:border-teal-400',
    accentRing: 'ring-teal-600/45 dark:ring-teal-400/45',
    mechanism:
      'Every photo is redrawn onto an off-screen HTML5 Canvas and re-encoded as clean JPEG pixels inside the citizen’s browser before upload.',
    staysPrivate:
      'Raw camera EXIF tags, embedded GPS coordinates, device model, and capture timestamps.',
    goesPublic: 'Only sanitized image pixels after human moderator approval.',
    proofRemoved: ['GPS', 'Device', 'Timestamp'],
    proofResult: 'Stripped',
  },
  {
    id: 2,
    numLabel: '02 · ~200m Generalizer',
    tag: 'Layer 2',
    shortLabel: '90–160m safe offset',
    title: 'Coordinate Generalizer',
    icon: MapPin,
    accentBg: 'bg-[#1E3A5F] dark:bg-blue-600',
    accentDot: 'bg-[#1E3A5F] dark:bg-blue-500',
    accentText: 'text-[#1E3A5F] dark:text-sky-300',
    accentBorder: 'border-[#1E3A5F] dark:border-blue-500',
    accentRing: 'ring-[#1E3A5F]/45 dark:ring-blue-400/45',
    mechanism:
      'Exact street-level coordinates are offset deterministically by 90–160 meters using a hash seed so the real issue remains inside a stable ~200m zone.',
    staysPrivate:
      'Exact pin (exact_lat, exact_lng) restricted exclusively to the Admin Console.',
    goesPublic:
      'Generalized zone center (public_lat, public_lng) and readable locality name.',
    proofSteps: ['Exact Pin', '90–160m Offset', '200m Ring'],
  },
  {
    id: 3,
    numLabel: '03 · AI + Human Gate',
    tag: 'Layer 3',
    shortLabel: 'Human final decision',
    title: 'AI Pre-Screen & Human Gate',
    icon: Sparkles,
    accentBg: 'bg-emerald-600',
    accentDot: 'bg-emerald-500',
    accentText: 'text-emerald-700 dark:text-emerald-300',
    accentBorder: 'border-emerald-600 dark:border-emerald-400',
    accentRing: 'ring-emerald-600/45 dark:ring-emerald-400/45',
    mechanism:
      'Gemini Vision flags spam, blurry shots, or prompt-injection attempts as advisory signals only — zero reports auto-publish.',
    staysPrivate:
      'Unapproved photos, moderator notes, and rejected evidence (permanently purged to null).',
    goesPublic:
      'Human-verified civic reports plus minimal status for anonymous Tracking IDs.',
    proofSteps: ['AI Flag', 'Human Gate', 'Purge on Reject'],
  },
] as const;

export function PrivacyProofStrip({ layer }: { layer: PrivacyLayerSpec }) {
  if (layer.proofRemoved && layer.proofResult) {
    return (
      <div className="civic-neu-inset mt-4 flex flex-wrap items-center gap-2 px-3.5 py-2.5 text-[11px] font-semibold">
        {layer.proofRemoved.map((item) => (
          <span
            key={item}
            className="rounded-full bg-red-600/10 px-2.5 py-0.5 text-red-700 line-through decoration-red-600/80 dark:bg-red-400/15 dark:text-red-300"
          >
            {item}
          </span>
        ))}
        <ArrowRight className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
        <span className="inline-flex items-center gap-1 rounded-full bg-teal-600 px-2.5 py-0.5 text-white">
          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
          <span>{layer.proofResult}</span>
        </span>
      </div>
    );
  }

  if (layer.proofSteps) {
    return (
      <div className="civic-neu-inset mt-4 flex flex-wrap items-center gap-1.5 px-3.5 py-2.5 text-[11px] font-semibold">
        {layer.proofSteps.map((label, idx) => {
          const isLast = idx === layer.proofSteps!.length - 1;
          return (
            <span key={label} className="inline-flex items-center gap-1.5">
              <span
                className={`rounded-full px-2.5 py-0.5 ${
                  isLast
                    ? `${layer.accentBg} text-white`
                    : 'bg-slate-200/90 text-slate-800 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                {label}
              </span>
              {!isLast && (
                <ArrowRight
                  className="h-3 w-3 text-slate-500 dark:text-slate-400"
                  aria-hidden="true"
                />
              )}
            </span>
          );
        })}
      </div>
    );
  }

  return null;
}

function SlabSchematic({ layerId }: { layerId: 1 | 2 | 3 }) {
  if (layerId === 1) {
    // Camera viewfinder schematic
    return (
      <div className="flex h-full w-full items-center justify-center rounded-xl border border-teal-500/35 bg-teal-600/10 dark:bg-teal-400/10">
        <div className="relative flex h-11 w-14 items-center justify-center rounded-lg border-2 border-dashed border-teal-600/70 dark:border-teal-400/70">
          <Camera className="h-5 w-5 text-teal-700 dark:text-teal-300" aria-hidden="true" />
        </div>
      </div>
    );
  }

  if (layerId === 2) {
    // Concentric ~200m privacy ring schematic
    return (
      <div className="flex h-full w-full items-center justify-center rounded-xl border border-[#1E3A5F]/25 bg-[#1E3A5F]/10 dark:border-blue-400/30 dark:bg-blue-500/10">
        <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-dashed border-[#1E3A5F]/70 dark:border-blue-400/75">
          <div className="flex h-6 w-6 items-center justify-center rounded-full bg-teal-600/25">
            <span className="h-2.5 w-2.5 rounded-full bg-[#1E3A5F] dark:bg-blue-400" />
          </div>
        </div>
      </div>
    );
  }

  // Shield verification gate schematic
  return (
    <div className="flex h-full w-full items-center justify-center rounded-xl border border-emerald-500/35 bg-emerald-600/10 dark:bg-emerald-400/10">
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-600 text-white">
        <ShieldCheck className="h-5 w-5" aria-hidden="true" />
      </div>
    </div>
  );
}

export function PrivacyStack3D() {
  const [exploded, setExploded] = useState(true);
  const [selectedId, setSelectedId] = useState<1 | 2 | 3>(1);
  const [simulating, setSimulating] = useState(false);
  const [pulseKey, setPulseKey] = useState(0);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const t of timers) clearTimeout(t);
    };
  }, []);

  const handleSimulateFlow = () => {
    for (const t of timersRef.current) clearTimeout(t);
    timersRef.current = [];

    setExploded(true);
    setSimulating(true);
    setSelectedId(1);
    setPulseKey((k) => k + 1);

    const t1 = setTimeout(() => setSelectedId(2), 900);
    const t2 = setTimeout(() => setSelectedId(3), 1800);
    const t3 = setTimeout(() => setSimulating(false), 2700);
    timersRef.current = [t1, t2, t3];
  };

  const activeLayer =
    PRIVACY_LAYERS.find((layer) => layer.id === selectedId) ?? PRIVACY_LAYERS[0]!;
  const ActiveIcon = activeLayer.icon;

  // Ordered bottom -> top visually so data pulse travels upward: Layer 1 bottom, Layer 3 top
  const visualOrder: readonly PrivacyLayerSpec[] = [
    PRIVACY_LAYERS[2]!,
    PRIVACY_LAYERS[1]!,
    PRIVACY_LAYERS[0]!,
  ];

  const getRowOffsetY = (indexFromTop: number): number => {
    if (exploded) return indexFromTop * 104 + 28;
    return indexFromTop * 26 + 96;
  };

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-civic-ink dark:text-slate-100 sm:text-3xl">
            Privacy Engineered Into Every Layer
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-700 dark:text-slate-300">
            Inspect the isometric cutaway hardware stack or simulate a live upload passing through all 3 safeguards.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleSimulateFlow}
            disabled={simulating}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-teal-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-teal-700 disabled:opacity-75"
          >
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span>{simulating ? 'Simulating Upload…' : 'Simulate Upload Flow'}</span>
          </button>

          <button
            type="button"
            onClick={() => setExploded((prev) => !prev)}
            aria-pressed={exploded}
            className="civic-neu-pill inline-flex min-h-[42px] items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-civic-ink transition-colors hover:bg-slate-300/60 dark:text-slate-200 dark:hover:bg-slate-700/70"
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{exploded ? 'Stack Layers' : 'Explode Layers'}</span>
          </button>
        </div>
      </div>

      <div className="mt-8 grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
        {/* Left: True 3D Isometric Hardware Cutaway Stack + Decoupled Non-Overlapping Label Column */}
        <div className="lg:col-span-6">
          <div className="civic-neu-inset relative min-h-[420px] overflow-hidden p-4 sm:p-6">
            <div className="relative flex min-h-[360px] items-center gap-3 sm:gap-5">
              {/* Isometric Slabs Column + Two Vertical Dashed Alignment Rods */}
              <div className="relative h-[360px] w-[148px] shrink-0 sm:w-[196px]">
                <div
                  className="pointer-events-none absolute bottom-10 left-[44px] top-10 border-l-2 border-dashed border-slate-400/60 dark:border-slate-600/70 sm:left-[62px]"
                  aria-hidden="true"
                >
                  {simulating && (
                    <span key={pulseKey} className="civic-3d-pulse-dot" />
                  )}
                </div>
                <div
                  className="pointer-events-none absolute bottom-10 left-[104px] top-10 border-l-2 border-dashed border-slate-400/45 dark:border-slate-600/55 sm:left-[150px]"
                  aria-hidden="true"
                />

                {visualOrder.map((layer, indexFromTop) => {
                  const isSelected = selectedId === layer.id;
                  const topPx = getRowOffsetY(indexFromTop);
                  return (
                    <button
                      key={layer.id}
                      type="button"
                      onClick={() => setSelectedId(layer.id)}
                      aria-pressed={isSelected}
                      aria-label={`Select ${layer.numLabel}`}
                      style={{
                        transform: `translate3d(${isSelected ? 8 : 0}px, ${topPx}px, 0)`,
                        zIndex: isSelected ? 30 : 20 - indexFromTop,
                      }}
                      className="civic-iso-cutaway-scene absolute inset-x-0 top-0 flex h-[86px] items-center justify-center transition-transform duration-300 focus:outline-none"
                    >
                      <div
                        style={{
                          transform: 'rotateX(54deg) rotateZ(-32deg)',
                        }}
                        className={`civic-iso-cutaway-slab h-[84px] w-[112px] rounded-[16px] border-2 bg-[#e8ecf2] p-1.5 dark:bg-[#1f2737] sm:h-[106px] sm:w-[142px] sm:rounded-[18px] sm:p-2 ${
                          isSelected
                            ? `${layer.accentBorder} ring-4 ${layer.accentRing}`
                            : 'border-slate-300/90 hover:border-slate-400 dark:border-slate-600/80 dark:hover:border-slate-500'
                        }`}
                      >
                        <SlabSchematic layerId={layer.id} />
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Dedicated Non-Overlapping Label Column (always crisp in Stacked & Exploded states) */}
              <div className="relative z-20 flex min-w-0 flex-1 flex-col justify-center gap-3">
                {visualOrder.map((layer) => {
                  const isSelected = selectedId === layer.id;
                  return (
                    <button
                      key={layer.id}
                      type="button"
                      onClick={() => setSelectedId(layer.id)}
                      aria-pressed={isSelected}
                      className={`min-h-[70px] w-full rounded-2xl border-2 px-3.5 py-2.5 text-left transition-all duration-200 ${
                        isSelected
                          ? `translate-x-1 bg-white shadow-md dark:bg-slate-900 ${layer.accentBorder}`
                          : 'border-slate-300/70 bg-white/80 hover:bg-white dark:border-slate-700/70 dark:bg-slate-900/70 dark:hover:bg-slate-900'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2.5 w-2.5 shrink-0 rounded-full ${layer.accentDot} ${
                            isSelected && simulating ? 'animate-ping' : ''
                          }`}
                          aria-hidden="true"
                        />
                        <span
                          className={`truncate font-mono text-[11px] font-bold ${layer.accentText}`}
                        >
                          {layer.numLabel}
                        </span>
                      </div>
                      <p className="mt-1 text-xs font-semibold leading-snug text-slate-700 dark:text-slate-300">
                        {layer.shortLabel}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Technical Proof Panel */}
        <div className="lg:col-span-6">
          <div className="civic-neu-card p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white ${activeLayer.accentBg}`}
              >
                <ActiveIcon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p
                  className={`font-mono text-xs font-bold uppercase tracking-wide ${activeLayer.accentText}`}
                >
                  {activeLayer.numLabel}
                </p>
                <h3 className="text-lg font-bold text-civic-ink dark:text-slate-100 sm:text-xl">
                  {activeLayer.title}
                </h3>
              </div>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {activeLayer.mechanism}
            </p>

            <PrivacyProofStrip layer={activeLayer} />

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <div className="civic-neu-inset p-4">
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-700 dark:text-slate-300">
                  Stays Private
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-civic-ink dark:text-slate-200">
                  {activeLayer.staysPrivate}
                </p>
              </div>
              <div className="civic-neu-inset p-4 ring-1 ring-emerald-500/25 dark:ring-emerald-400/25">
                <p className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Goes Public</span>
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-civic-ink dark:text-slate-200">
                  {activeLayer.goesPublic}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
