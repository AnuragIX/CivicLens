'use client';

import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  EyeOff,
  Layers,
  MapPin,
  Sparkles,
} from 'lucide-react';

export interface PrivacyLayerSpec {
  id: 1 | 2 | 3;
  tag: string;
  shortTab: string;
  title: string;
  shortLabel: string;
  icon: typeof EyeOff;
  accentBg: string;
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
    tag: 'Layer 1',
    shortTab: '1. EXIF',
    title: 'On-Device EXIF Stripper',
    shortLabel: 'Canvas JPEG re-encode',
    icon: EyeOff,
    accentBg: 'bg-teal-600',
    accentText: 'text-teal-700 dark:text-teal-300',
    accentBorder: 'border-teal-600 dark:border-teal-400',
    accentRing: 'ring-teal-600/50 dark:ring-teal-400/50',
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
    tag: 'Layer 2',
    shortTab: '2. ~200m',
    title: 'Coordinate Generalizer',
    shortLabel: '90–160m safe offset',
    icon: MapPin,
    accentBg: 'bg-[#1E3A5F] dark:bg-blue-600',
    accentText: 'text-[#1E3A5F] dark:text-sky-300',
    accentBorder: 'border-[#1E3A5F] dark:border-blue-500',
    accentRing: 'ring-[#1E3A5F]/50 dark:ring-blue-400/50',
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
    tag: 'Layer 3',
    shortTab: '3. Human Gate',
    title: 'AI Pre-Screen & Human Gate',
    shortLabel: 'Human final decision',
    icon: Sparkles,
    accentBg: 'bg-emerald-600',
    accentText: 'text-emerald-700 dark:text-emerald-300',
    accentBorder: 'border-emerald-600 dark:border-emerald-400',
    accentRing: 'ring-emerald-600/50 dark:ring-emerald-400/50',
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
  const [exploded, setExploded] = useState(true);
  const [selectedId, setSelectedId] = useState<1 | 2 | 3>(1);

  const activeLayer =
    PRIVACY_LAYERS.find((layer) => layer.id === selectedId) ?? PRIVACY_LAYERS[0]!;
  const ActiveIcon = activeLayer.icon;

  const getSlabTransform = (id: 1 | 2 | 3): string => {
    const stepY = exploded ? 94 : 20;
    const baseY = (id - 1) * stepY;
    const baseZ = (3 - id) * (exploded ? 14 : 8);
    const activeX = selectedId === id ? 12 : 0;
    const activeZ = selectedId === id ? 16 : 0;
    return `translate3d(${activeX}px, ${baseY}px, ${baseZ + activeZ}px)`;
  };

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-civic-ink dark:text-slate-100 sm:text-3xl">
            Privacy Engineered Into Every Layer
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-700 dark:text-slate-300">
            Select any clay slab below to inspect what stays strictly private versus what reaches the public map.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setExploded((prev) => !prev)}
          aria-pressed={exploded}
          className="inline-flex min-h-[44px] w-fit items-center gap-2 rounded-full bg-[#1E3A5F] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-slate-900 dark:bg-blue-600 dark:hover:bg-blue-700"
        >
          <Layers className="h-4 w-4" aria-hidden="true" />
          <span>{exploded ? 'Stack Layers' : 'Explode Layers'}</span>
        </button>
      </div>

      <div className="mt-8 grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
        {/* Left: Sculpted Stepped 3D Clay Slabs — ALL 3 titles 100% readable */}
        <div className="lg:col-span-6">
          <div className="civic-3d-scene hidden min-h-[390px] items-center justify-center md:flex">
            <div className="civic-iso-stack relative h-[300px] w-[360px] lg:w-[390px]">
              {PRIVACY_LAYERS.map((layer) => {
                const Icon = layer.icon;
                const isSelected = selectedId === layer.id;
                const zIndex = isSelected ? 40 : 40 - layer.id * 10;
                return (
                  <button
                    key={layer.id}
                    type="button"
                    onClick={() => setSelectedId(layer.id)}
                    aria-pressed={isSelected}
                    style={{ transform: getSlabTransform(layer.id), zIndex }}
                    className={`civic-iso-layer absolute inset-x-0 top-0 flex h-[84px] items-center gap-3.5 rounded-[20px] border-2 bg-[#e8ecf2] px-4 text-left dark:bg-[#1f2737] ${
                      isSelected
                        ? `${layer.accentBorder} ring-4 ${layer.accentRing}`
                        : 'border-slate-300/90 dark:border-slate-600/80'
                    }`}
                  >
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white ${layer.accentBg}`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full bg-white/90 px-2 py-0.5 font-mono text-[10px] font-bold dark:bg-slate-900/90 ${layer.accentText}`}
                        >
                          {layer.tag}
                        </span>
                        <span className="truncate text-[11px] font-medium text-slate-600 dark:text-slate-400">
                          {layer.shortLabel}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                        {layer.title}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Layer Quick-Select Buttons */}
          <div
            className="mt-2 hidden justify-center gap-2 md:flex"
            role="tablist"
            aria-label="Select privacy architecture layer"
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
                  className={`min-h-[38px] rounded-full px-3.5 text-xs font-semibold transition-colors ${
                    active
                      ? `${layer.accentBg} text-white shadow-sm`
                      : 'civic-neu-pill text-slate-700 hover:bg-slate-300/60 dark:text-slate-200 dark:hover:bg-slate-700/70'
                  }`}
                >
                  {layer.tag}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Dynamic Specification Panel + Solid Visual Proof Strip */}
        <div className="lg:col-span-6">
          <div className="civic-neu-card p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white ${activeLayer.accentBg}`}
              >
                <ActiveIcon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className={`font-mono text-xs font-bold uppercase tracking-wide ${activeLayer.accentText}`}>
                  {activeLayer.tag}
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
