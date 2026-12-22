'use client';

import { useEffect, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  MapPin,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { PublicCivicReport } from '@/lib/types';

interface ExifXray3DProps {
  sampleReport: PublicCivicReport | null;
}

const EXIF_ROWS = [
  { label: 'Hidden GPS Coordinates', icon: MapPin },
  { label: 'Device & Camera ID', icon: Camera },
  { label: 'Capture Timestamp', icon: Clock },
] as const;

export function ExifXray3D({ sampleReport }: ExifXray3DProps) {
  const [stripped, setStripped] = useState(false);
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

  const handleMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!canTilt) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const nx = (event.clientX - rect.left) / rect.width - 0.5;
    const ny = (event.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-ny * 6).toFixed(2)),
      ry: Number((nx * 7).toFixed(2)),
    });
  };

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
        {/* Left: Explanation, Solid Toggle & Live Checklist */}
        <div className="space-y-5 lg:col-span-5">
          <div className="space-y-2">
            <h2 className="text-2xl font-bold tracking-tight text-civic-ink dark:text-slate-100 sm:text-3xl">
              See What Leaves Your Phone.
            </h2>
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              Every smartphone photo hides your exact GPS coordinates, camera
              model, and timestamp inside EXIF metadata. CivicLens redraws your
              photo on a local browser Canvas so only clean pixels are ever
              uploaded.
            </p>
          </div>

          {/* Interactive solid segmented switch */}
          <div
            className="civic-neu-inset inline-flex w-full p-1 sm:w-auto"
            role="tablist"
            aria-label="Compare photo metadata before and after EXIF stripping"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!stripped}
              onClick={() => setStripped(false)}
              className={`min-h-[42px] flex-1 rounded-2xl px-4 text-xs font-semibold transition-colors sm:flex-initial ${
                !stripped
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-slate-700 hover:text-civic-ink dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              Original Phone Photo
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={stripped}
              onClick={() => setStripped(true)}
              className={`min-h-[42px] flex-1 rounded-2xl px-4 text-xs font-semibold transition-colors sm:flex-initial ${
                stripped
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-700 hover:text-civic-ink dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              After CivicLens Strip
            </button>
          </div>

          {/* Live 3-row metadata checklist */}
          <ul className="space-y-2.5">
            {EXIF_ROWS.map((row) => {
              const Icon = row.icon;
              return (
                <li
                  key={row.label}
                  className="civic-neu-card-sm flex items-center justify-between gap-3 px-4 py-3 text-xs"
                >
                  <span className="flex items-center gap-2 font-semibold text-civic-ink dark:text-slate-100">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        stripped
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-red-600 dark:text-red-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span>{row.label}</span>
                  </span>

                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      stripped
                        ? 'bg-emerald-600/15 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-300'
                        : 'bg-red-600/15 text-red-700 dark:bg-red-400/15 dark:text-red-300'
                    }`}
                  >
                    {stripped ? (
                      <>
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        <span>Stripped (0 bytes)</span>
                      </>
                    ) : (
                      <>
                        <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                        <span>Exposed</span>
                      </>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Right: Pointer-Tilting 3D Sculpted Evidence Photo Stage */}
        <div className="lg:col-span-7">
          <div
            className="civic-3d-scene py-4"
            onPointerMove={handleMove}
            onPointerLeave={() => setTilt({ rx: 0, ry: 0 })}
          >
            <div
              className="civic-3d-stage civic-neu-card civic-3d-plinth relative p-3.5 sm:p-4"
              style={
                canTilt
                  ? { transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)` }
                  : undefined
              }
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[22px] bg-slate-200 dark:bg-slate-800">
                {sampleReport?.image_data ? (
                  <img
                    src={sampleReport.image_data}
                    alt={sampleReport.title}
                    className={`h-full w-full object-cover transition-all duration-500 ${
                      stripped ? 'brightness-100' : 'brightness-90'
                    }`}
                  />
                ) : (
                  <div className="civic-map-grid flex h-full items-center justify-center text-xs font-medium text-slate-600 dark:text-slate-400">
                    Verified civic photograph preview
                  </div>
                )}

                {/* Subtle status tint veil strictly solid opacity */}
                <div
                  className={`pointer-events-none absolute inset-0 transition-colors duration-300 ${
                    stripped ? 'bg-emerald-950/0' : 'bg-slate-950/20'
                  }`}
                  aria-hidden="true"
                />
              </div>

              {/* 3 Z-Elevated Danger Metadata Tags (float off photo in Original mode, lift away when Stripped) */}
              <div
                aria-hidden={stripped}
                className="pointer-events-none absolute inset-0"
              >
                {/* Tag 1: GPS */}
                <div
                  style={{
                    transform: stripped
                      ? 'translate3d(0, -18px, 70px) scale(0.9)'
                      : 'translate3d(0, 0, 44px) scale(1)',
                  }}
                  className={`absolute left-5 top-7 transition-all duration-500 sm:left-7 sm:top-9 ${
                    stripped ? 'opacity-0' : 'opacity-100'
                  }`}
                >
                  <div className="rounded-xl border-2 border-red-500 bg-white px-3 py-1.5 shadow-lg dark:bg-slate-900">
                    <p className="font-mono text-[10px] font-bold text-red-700 dark:text-red-400">
                      EXIF GPS · 26.43332° N, 91.62172° E
                    </p>
                  </div>
                  <div className="ml-6 h-5 w-0.5 bg-red-500" />
                  <div className="ml-[21px] h-2 w-2 rounded-full bg-red-500" />
                </div>

                {/* Tag 2: Device */}
                <div
                  style={{
                    transform: stripped
                      ? 'translate3d(0, -18px, 70px) scale(0.9)'
                      : 'translate3d(0, 0, 44px) scale(1)',
                  }}
                  className={`absolute right-5 top-1/2 -translate-y-1/2 transition-all duration-500 sm:right-7 ${
                    stripped ? 'opacity-0' : 'opacity-100'
                  }`}
                >
                  <div className="rounded-xl border-2 border-amber-500 bg-white px-3 py-1.5 shadow-lg dark:bg-slate-900">
                    <p className="font-mono text-[10px] font-bold text-amber-800 dark:text-amber-300">
                      DEVICE · Smartphone Camera Sensor
                    </p>
                  </div>
                  <div className="mr-8 ml-auto h-4 w-0.5 bg-amber-500" />
                  <div className="mr-[29px] ml-auto h-2 w-2 rounded-full bg-amber-500" />
                </div>

                {/* Tag 3: Timestamp */}
                <div
                  style={{
                    transform: stripped
                      ? 'translate3d(0, -18px, 70px) scale(0.9)'
                      : 'translate3d(0, 0, 44px) scale(1)',
                  }}
                  className={`absolute bottom-7 left-7 transition-all duration-500 sm:bottom-9 sm:left-10 ${
                    stripped ? 'opacity-0' : 'opacity-100'
                  }`}
                >
                  <div className="ml-5 h-2 w-2 rounded-full bg-red-500" />
                  <div className="ml-[23px] h-4 w-0.5 bg-red-500" />
                  <div className="rounded-xl border-2 border-red-500 bg-white px-3 py-1.5 shadow-lg dark:bg-slate-900">
                    <p className="font-mono text-[10px] font-bold text-red-700 dark:text-red-400">
                      TIMESTAMP · Captured Locally
                    </p>
                  </div>
                </div>
              </div>

              {/* Clean Emerald Shield Badge snapping into focus when Stripped */}
              <div
                style={{
                  transform: stripped
                    ? 'translate(-50%, -50%) translateZ(48px) scale(1)'
                    : 'translate(-50%, -50%) translateZ(20px) scale(0.9)',
                }}
                aria-hidden={!stripped}
                className={`pointer-events-none absolute left-1/2 top-1/2 transition-all duration-500 ${
                  stripped ? 'opacity-100' : 'opacity-0'
                }`}
              >
                <span className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border-2 border-white bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-xl">
                  <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Clean JPEG Pixels Only · EXIF Purged</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
