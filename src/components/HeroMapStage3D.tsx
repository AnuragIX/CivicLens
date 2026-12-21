'use client';

import 'maplibre-gl/dist/maplibre-gl.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCw, WifiOff } from 'lucide-react';
import { useTheme } from '@/components/ThemeProvider';
import {
  buildAnimatedPinHtml,
  DEFAULT_RANGIA_COORDS,
  getSeverityColorHex,
} from '@/lib/format';
import { loadMapLibre } from '@/lib/loadMapLibre';
import {
  createCirclePolygonGeoJson,
  getMapStyleInput,
  MAP_STYLE_OPTIONS,
  type MapStyleId,
} from '@/lib/mapTiles';
import type { PublicCivicReport } from '@/lib/types';

interface HeroMapStage3DProps {
  reports: PublicCivicReport[];
  variant?: 'atlas';
  className?: string;
  frameClassName?: string;
}

const ATLAS_ZONES_SOURCE = 'civiclens-atlas-privacy-zones';
const ATLAS_ZONES_FILL = 'civiclens-atlas-privacy-zones-fill';
const ATLAS_ZONES_LINE = 'civiclens-atlas-privacy-zones-line';

export function HeroMapStage3D({
  reports,
  className = 'h-[340px] sm:h-[440px]',
  frameClassName = 'rounded-xl border border-slate-200 dark:border-slate-800',
}: HeroMapStage3DProps) {
  const { theme } = useTheme();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import('maplibre-gl').Map | null>(null);
  const markersRef = useRef<import('maplibre-gl').Marker[]>([]);

  const approvedReports = useMemo(
    () => reports.filter((r) => r.status === 'APPROVED'),
    [reports]
  );
  const reportsRef = useRef<PublicCivicReport[]>(approvedReports);
  const initialThemeRef = useRef(theme);
  const prevThemeRef = useRef(theme);
  const isFirstStyleRef = useRef(true);

  const [mapReady, setMapReady] = useState(false);
  const [mapStyle, setMapStyle] = useState<MapStyleId>(() =>
    theme === 'dark' ? 'dark' : 'street'
  );
  const [tilesOffline, setTilesOffline] = useState(false);

  useEffect(() => {
    reportsRef.current = approvedReports;
  }, [approvedReports]);

  const syncZonesLayer = useCallback((force = false) => {
    const map = mapRef.current;
    if (!map || (!force && !map.isStyleLoaded())) return;

    const features = reportsRef.current.map((report) =>
      createCirclePolygonGeoJson(report.public_lng, report.public_lat, 200, 48, {
        tracking_id: report.tracking_id,
      })
    );

    const geojson = {
      type: 'FeatureCollection' as const,
      features,
    };

    const existing = map.getSource(ATLAS_ZONES_SOURCE) as
      | import('maplibre-gl').GeoJSONSource
      | undefined;

    if (existing) {
      existing.setData(geojson as unknown as Parameters<typeof existing.setData>[0]);
      return;
    }

    map.addSource(ATLAS_ZONES_SOURCE, {
      type: 'geojson',
      data: geojson as unknown as import('maplibre-gl').GeoJSONSourceSpecification['data'],
    });

    map.addLayer({
      id: ATLAS_ZONES_FILL,
      type: 'fill',
      source: ATLAS_ZONES_SOURCE,
      paint: {
        'fill-color': '#0D9488',
        'fill-opacity': 0.16,
      },
    });

    map.addLayer({
      id: ATLAS_ZONES_LINE,
      type: 'line',
      source: ATLAS_ZONES_SOURCE,
      paint: {
        'line-color': '#0D9488',
        'line-width': 2,
        'line-dasharray': [4, 3],
      },
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    let resizeTimer: ReturnType<typeof setTimeout> | undefined;

    async function initMap() {
      const container = containerRef.current;
      if (!container) return;

      const maplibregl = await loadMapLibre();
      if (cancelled || !containerRef.current || mapRef.current) return;

      const first = reportsRef.current[0];
      const startStyle: MapStyleId =
        initialThemeRef.current === 'dark' ? 'dark' : 'street';
      let errorCount = 0;

      const map = new maplibregl.Map({
        container: containerRef.current,
        style: getMapStyleInput(startStyle),
        // MapLibre strictly uses [lng, lat]
        center: first
          ? [first.public_lng, first.public_lat]
          : [DEFAULT_RANGIA_COORDS.lng, DEFAULT_RANGIA_COORDS.lat],
        zoom: 14.3,
        pitch: 56,
        bearing: -20,
        maxZoom: 18,
        scrollZoom: false,
        attributionControl: { compact: true },
      });

      map.on('style.load', () => {
        if (cancelled) return;
        errorCount = 0;
        setTilesOffline(false);
        syncZonesLayer(true);
      });

      map.on('load', () => {
        if (cancelled) return;
        errorCount = 0;
        setTilesOffline(false);
      });

      map.on('idle', () => {
        if (cancelled) return;
        if (typeof navigator === 'undefined' || navigator.onLine !== false) {
          errorCount = 0;
          setTilesOffline(false);
        }
      });

      map.on('error', () => {
        if (cancelled) return;
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          setTilesOffline(true);
          return;
        }
        errorCount += 1;
        if (errorCount >= 4) {
          setTilesOffline(true);
        }
      });

      mapRef.current = map;
      setMapReady(true);

      resizeTimer = setTimeout(() => {
        map.resize();
      }, 150);
    }

    void initMap();

    return () => {
      cancelled = true;
      if (resizeTimer !== undefined) clearTimeout(resizeTimer);
      for (const marker of markersRef.current) marker.remove();
      markersRef.current = [];
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      isFirstStyleRef.current = true;
      setMapReady(false);
    };
  }, [syncZonesLayer]);

  useEffect(() => {
    if (prevThemeRef.current === theme) return;
    prevThemeRef.current = theme;
    setMapStyle(theme === 'dark' ? 'dark' : 'street');
  }, [theme]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;
    if (isFirstStyleRef.current) {
      isFirstStyleRef.current = false;
      return;
    }
    map.setStyle(getMapStyleInput(mapStyle));
  }, [mapStyle, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;

    let cancelled = false;
    syncZonesLayer();

    async function syncMarkers() {
      const maplibregl = await loadMapLibre();
      if (cancelled || !mapRef.current) return;

      for (const marker of markersRef.current) marker.remove();
      markersRef.current = [];

      const activeReports = reportsRef.current;
      activeReports.forEach((report) => {
        const el = document.createElement('div');
        el.className = 'civiclens-pin-icon';
        el.innerHTML = buildAnimatedPinHtml(
          getSeverityColorHex(report.severity),
          28,
          { pulse: report.severity === 'High' }
        );
        el.title = `${report.title} (${report.locality})`;
        el.addEventListener('click', (event) => {
          event.stopPropagation();
          mapRef.current?.flyTo({
            center: [report.public_lng, report.public_lat],
            zoom: 14.9,
            pitch: 56,
            duration: 650,
          });
        });

        const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' })
          .setLngLat([report.public_lng, report.public_lat])
          .addTo(mapRef.current!);
        markersRef.current.push(marker);
      });

      const first = activeReports[0];
      if (first && mapRef.current) {
        mapRef.current.easeTo({
          center: [first.public_lng, first.public_lat],
          zoom: 14.3,
          pitch: 56,
          bearing: -20,
          duration: 600,
        });
      }
    }

    void syncMarkers();

    return () => {
      cancelled = true;
    };
  }, [approvedReports, mapReady, syncZonesLayer]);

  const handleRotate = () => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({
      bearing: map.getBearing() + 45,
      pitch: 56,
      duration: 600,
    });
  };

  return (
    <div
      className={`relative isolate z-0 w-full overflow-hidden bg-[#eef2f6] dark:bg-[#182030] ${frameClassName} ${className}`}
    >
      <div
        ref={containerRef}
        className="civic-map-grid h-full w-full"
        role="application"
        aria-label="Live interactive 3D atlas displaying verified public civic issues with ~200m privacy zones"
      />

      {/* Compact top-right Map | Sat | Dark + Rotate switcher */}
      <div className="pointer-events-none absolute right-3 top-3 z-10 flex items-center gap-1.5">
        <div
          role="group"
          aria-label="Atlas map style"
          className="pointer-events-auto inline-flex items-center rounded-lg border border-slate-200/90 bg-white/95 p-0.5 shadow-sm dark:border-slate-700/80 dark:bg-slate-900/95"
        >
          {MAP_STYLE_OPTIONS.map((opt) => {
            const active = mapStyle === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMapStyle(opt.id)}
                aria-pressed={active}
                className={`min-h-[30px] rounded-md px-2.5 text-[11px] font-semibold transition-colors ${
                  active
                    ? 'bg-[#1E3A5F] text-white dark:bg-teal-600'
                    : 'text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleRotate}
          title="Rotate 3D view by 45 degrees"
          aria-label="Rotate 3D map view by 45 degrees"
          className="pointer-events-auto inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-slate-200/90 bg-white/95 text-slate-800 shadow-sm transition-colors hover:bg-slate-100 dark:border-slate-700/80 dark:bg-slate-900/95 dark:text-slate-100 dark:hover:bg-slate-800"
        >
          <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {tilesOffline && (
        <div className="pointer-events-none absolute left-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50/95 px-2.5 py-1 text-[11px] font-semibold text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/90 dark:text-amber-200">
          <WifiOff className="h-3 w-3" aria-hidden="true" />
          <span>Offline grid active</span>
        </div>
      )}
    </div>
  );
}
