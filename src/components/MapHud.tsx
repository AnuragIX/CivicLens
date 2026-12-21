'use client';

import { Compass, Maximize2, Minus, Plus } from 'lucide-react';
import { MAP_TILE_PRESETS, type MapStyleId } from '@/lib/mapTiles';

interface MapStyleSwitcherProps {
  value: MapStyleId;
  onChange: (style: MapStyleId) => void;
  compact?: boolean;
}

export function MapStyleSwitcher({
  value,
  onChange,
  compact = false,
}: MapStyleSwitcherProps) {
  const isDark = value === 'dark';

  return (
    <div
      role="group"
      aria-label="Map style switcher"
      className={`pointer-events-auto inline-flex items-center gap-0.5 rounded-full border p-1 shadow-lg backdrop-blur-md transition-colors ${
        isDark
          ? 'border-slate-700/80 bg-slate-900/80 text-slate-200'
          : 'border-white/80 bg-white/85 text-slate-700'
      }`}
    >
      {MAP_TILE_PRESETS.map((preset) => {
        const active = value === preset.id;
        return (
          <button
            key={preset.id}
            type="button"
            onClick={() => onChange(preset.id)}
            aria-pressed={active}
            className={`rounded-full font-semibold transition-all ${
              compact
                ? 'min-h-[28px] px-2.5 text-[10px]'
                : 'min-h-[30px] px-3 text-[11px]'
            } ${
              active
                ? isDark
                  ? 'bg-teal-500 text-slate-950 shadow-sm'
                  : 'bg-civic-navy text-white shadow-sm'
                : isDark
                  ? 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  : 'text-slate-700 hover:bg-slate-200/70 hover:text-civic-ink'
            }`}
          >
            {preset.label}
          </button>
        );
      })}
    </div>
  );
}

interface MapZoomHudProps {
  dark?: boolean;
  compact?: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitAll?: () => void;
  onFlyLocal?: () => void;
}

export function MapZoomHud({
  dark = false,
  compact = false,
  onZoomIn,
  onZoomOut,
  onFitAll,
  onFlyLocal,
}: MapZoomHudProps) {
  const surfaceClasses = dark
    ? 'border-slate-700/80 bg-slate-900/80 text-slate-100 hover:bg-slate-800'
    : 'border-white/80 bg-white/85 text-civic-ink hover:bg-white';

  const btnSize = compact ? 'h-8 w-8' : 'h-9 w-9';

  return (
    <div className="pointer-events-auto flex flex-col gap-1.5">
      <div
        className={`flex flex-col overflow-hidden rounded-full border shadow-lg backdrop-blur-md ${
          dark ? 'border-slate-700/80 bg-slate-900/80' : 'border-white/80 bg-white/85'
        }`}
      >
        <button
          type="button"
          onClick={onZoomIn}
          aria-label="Zoom in"
          title="Zoom in"
          className={`flex items-center justify-center transition-colors ${btnSize} ${
            dark
              ? 'text-slate-100 hover:bg-slate-800'
              : 'text-civic-ink hover:bg-slate-100'
          }`}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
        <div
          className={`mx-2 h-px ${dark ? 'bg-slate-700/80' : 'bg-slate-200'}`}
          aria-hidden="true"
        />
        <button
          type="button"
          onClick={onZoomOut}
          aria-label="Zoom out"
          title="Zoom out"
          className={`flex items-center justify-center transition-colors ${btnSize} ${
            dark
              ? 'text-slate-100 hover:bg-slate-800'
              : 'text-civic-ink hover:bg-slate-100'
          }`}
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {onFitAll && (
        <button
          type="button"
          onClick={onFitAll}
          aria-label="Fit all verified issues"
          title="Fit all verified issues"
          className={`flex items-center justify-center rounded-full border shadow-lg backdrop-blur-md transition-colors ${btnSize} ${surfaceClasses}`}
        >
          <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}

      {onFlyLocal && (
        <button
          type="button"
          onClick={onFlyLocal}
          aria-label="Focus Assam local area"
          title="Focus Rangia / Guwahati, Assam"
          className={`inline-flex h-9 items-center gap-1 rounded-full border px-2.5 text-[10px] font-bold shadow-lg backdrop-blur-md transition-colors ${surfaceClasses}`}
        >
          <Compass className="h-3.5 w-3.5 shrink-0 text-teal-600" aria-hidden="true" />
          <span>Assam</span>
        </button>
      )}
    </div>
  );
}
