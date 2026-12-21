'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  EyeOff,
  MapPin,
  Play,
  Sparkles,
} from 'lucide-react';

const CivicDioramaThree = dynamic(
  () =>
    import('@/components/CivicDioramaThree').then(
      (mod) => mod.CivicDioramaThree
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[#132238] text-xs font-medium text-slate-300 dark:bg-[#0d1422]">
        Loading interactive Three.js 3D diorama…
      </div>
    ),
  }
);

export interface PrivacyLayerSpec {
  id: 1 | 2 | 3;
  numLabel: string;
  dockLabel: string;
  tag: string;
  title: string;
  icon: typeof EyeOff;
  accentBg: string;
  accentText: string;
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
    dockLabel: '1. EXIF Strip',
    tag: 'Layer 1',
    title: 'On-Device EXIF Stripper',
    icon: EyeOff,
    accentBg: 'bg-teal-600',
    accentText: 'text-teal-700 dark:text-teal-300',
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
    numLabel: '02 · ~200m Dome',
    dockLabel: '2. ~200m Dome',
    tag: 'Layer 2',
    title: 'Coordinate Generalizer',
    icon: MapPin,
    accentBg: 'bg-[#1E3A5F] dark:bg-blue-600',
    accentText: 'text-[#1E3A5F] dark:text-sky-300',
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
    numLabel: '03 · Human Gate',
    dockLabel: '3. Human Gate',
    tag: 'Layer 3',
    title: 'AI Pre-Screen & Human Gate',
    icon: Sparkles,
    accentBg: 'bg-emerald-600',
    accentText: 'text-emerald-700 dark:text-emerald-300',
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

export function PrivacyStack3D() {
  const [selectedId, setSelectedId] = useState<1 | 2 | 3>(2);
  const [simulating, setSimulating] = useState(false);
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

    setSimulating(true);
    setSelectedId(1);

    const t1 = setTimeout(() => setSelectedId(2), 1400);
    const t2 = setTimeout(() => setSelectedId(3), 2900);
    const t3 = setTimeout(() => setSimulating(false), 4500);
    timersRef.current = [t1, t2, t3];
  };

  const activeLayer =
    PRIVACY_LAYERS.find((layer) => layer.id === selectedId) ?? PRIVACY_LAYERS[0]!;
  const ActiveIcon = activeLayer.icon;

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-civic-ink dark:text-slate-100 sm:text-3xl">
            Privacy Engineered Into Every Layer
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-700 dark:text-slate-300">
            Orbit the procedural 3D neighborhood diorama or simulate a live upload sweeping through all 3 safeguards.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSimulateFlow}
          disabled={simulating}
          className="inline-flex min-h-[42px] w-fit items-center gap-2 rounded-full bg-teal-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-teal-700 disabled:opacity-75"
        >
          <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
          <span>{simulating ? 'Simulating Upload…' : 'Simulate Upload Flow'}</span>
        </button>
      </div>

      <div className="mt-8 grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
        {/* Left: Live Interactive Three.js 3D Neighborhood & Privacy Shield Engine */}
        <div className="lg:col-span-6">
          <div className="civic-neu-card p-2.5 sm:p-3">
            <div className="relative h-[400px] w-full overflow-hidden rounded-[22px] bg-[#132238] dark:bg-[#0d1422]">
              <CivicDioramaThree
                mode="privacy-desktop"
                activeLayer={selectedId}
                simulating={simulating}
              />

              {/* Top-left subtle label */}
              <div className="pointer-events-none absolute left-3.5 top-3.5 z-10">
                <span className="inline-flex items-center rounded-full border border-white/10 bg-slate-950/65 px-3 py-1 text-[11px] font-semibold text-slate-200 backdrop-blur-sm">
                  Interactive Three.js 3D · Drag to Orbit
                </span>
              </div>

              {/* Bottom-center interactive floating layer dock */}
              <div
                role="tablist"
                aria-label="Inspect 3D privacy layer"
                className="absolute bottom-3.5 left-1/2 z-10 inline-flex -translate-x-1/2 items-center gap-1 rounded-full border border-white/15 bg-slate-950/75 p-1 backdrop-blur-sm"
              >
                {PRIVACY_LAYERS.map((layer) => {
                  const active = selectedId === layer.id;
                  return (
                    <button
                      key={layer.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedId(layer.id)}
                      className={`whitespace-nowrap rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                        active
                          ? `${layer.accentBg} text-white shadow-sm`
                          : 'text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      {layer.dockLabel}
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
