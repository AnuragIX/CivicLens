'use client';

import {
  Compass,
  Layers,
  Map as MapIcon,
  Maximize2,
  Minus,
  Moon,
  Plus,
} from 'lucide-react';
import { MAP_STYLE_OPTIONS, type MapStyleId } from '@/lib/mapTiles';

const STYLE_ICONS: Record<MapStyleId, typeof MapIcon> = {
  street: MapIcon,
  satellite: Layers,
  dark: Moon,
};

interface MapStyleSwitcherProps {
  value: MapStyleId;
  onChange: (style: MapStyleId) => void;
  compact?: boolean;
  show3DToggle?: boolean;
  is3D?: boolean;
  onToggle3D?: () => void;
}

export function MapStyleSwitcher({
  value,
  onChange,
  compact = false,
  show3DToggle = false,
  is3D = false,
  onToggle3D,
}: MapStyleSwitcherProps) {
  return (
    <div className="pointer-events-auto inline-flex items-center gap-1.5">
      <div
        role="group"
        aria-label="Map style switcher"
        className="inline-flex items-center gap-0.5 rounded-full border border-slate-200/80 bg-white/90 p-1 shadow-md backdrop-blur-md dark:border-slate-700/80 dark:bg-slate-900/90"
      >
        {MAP_STYLE_OPTIONS.map((option) => {
          const Icon = STYLE_ICONS[option.id];
          const active = value === option.id;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => onChange(option.id)}
              aria-pressed={active}
              className={`inline-flex items-center gap-1 rounded-full font-semibold transition-all ${
                compact
                  ? 'h-6 px-2 text-[10px]'
                  : 'h-7 px-2.5 text-[11px]'
              } ${
                active
                  ? 'bg-civic-navy text-white shadow-sm dark:bg-teal-500 dark:text-slate-950'
                  : 'text-slate-700 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
              }`}
            >
              <Icon className={compact ? 'h-2.5 w-2.5' : 'h-3 w-3'} aria-hidden="true" />
              <span>{option.label}</span>
            </button>
          );
        })}
      </div>

      {show3DToggle && onToggle3D && (
        <button
          type="button"
          onClick={onToggle3D}
          aria-pressed={is3D}
          title={is3D ? 'Switch to flat 2D view' : 'Switch to 3D tilted view'}
          className={`inline-flex h-8 items-center justify-center rounded-full border px-2.5 text-xs font-bold shadow-md backdrop-blur-md transition-all ${
            is3D
              ? 'border-teal-500 bg-teal-600 text-white'
              : 'border-slate-200/80 bg-white/90 text-slate-800 hover:bg-white dark:border-slate-700/80 dark:bg-slate-900/90 dark:text-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          {is3D ? '2D' : '3D'}
        </button>
      )}
    </div>
  );
}

interface MapZoomHudProps {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitAll?: () => void;
  onFlyLocal?: () => void;
}

export function MapZoomHud({
  onZoomIn,
  onZoomOut,
  onFitAll,
  onFlyLocal,
}: MapZoomHudProps) {
  const btnClasses =
    'flex h-9 w-9 items-center justify-center text-slate-800 transition-colors hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800';

  return (
    <div className="pointer-events-auto flex flex-col divide-y divide-slate-200/70 overflow-hidden rounded-2xl border border-slate-200/80 bg-white/90 shadow-md backdrop-blur-md dark:divide-slate-700/70 dark:border-slate-700/80 dark:bg-slate-900/90">
      <button
        type="button"
        onClick={onZoomIn}
        aria-label="Zoom in"
        title="Zoom in"
        className={btnClasses}
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={onZoomOut}
        aria-label="Zoom out"
        title="Zoom out"
        className={btnClasses}
      >
        <Minus className="h-4 w-4" aria-hidden="true" />
      </button>
      {onFitAll && (
        <button
          type="button"
          onClick={onFitAll}
          aria-label="Fit all verified issues"
          title="Fit all verified issues"
          className={btnClasses}
        >
          <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
      {onFlyLocal && (
        <button
          type="button"
          onClick={onFlyLocal}
          aria-label="Focus Assam / Rangia"
          title="Focus Assam / Rangia"
          className={btnClasses}
        >
          <Compass className="h-4 w-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
