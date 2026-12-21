'use client';

import 'maplibre-gl/dist/maplibre-gl.css';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ShieldCheck, WifiOff } from 'lucide-react';
import { MapStyleSwitcher, MapZoomHud } from '@/components/MapHud';
import { useTheme } from '@/components/ThemeProvider';
import { buildAnimatedPinHtml, getSeverityColorHex } from '@/lib/format';
import { loadMapLibre } from '@/lib/loadMapLibre';
import {
  createCirclePolygonGeoJson,
  getMapStyleInput,
  type MapStyleId,
} from '@/lib/mapTiles';
import type { ReportSeverity } from '@/lib/types';

interface IssueMiniMapProps {
  publicLat: number;
  publicLng: number;
  locality: string;
  severity: ReportSeverity;
}

const MINI_ZONE_SOURCE = 'civiclens-mini-zone';
const MINI_ZONE_FILL = 'civiclens-mini-zone-fill';
const MINI_ZONE_LINE = 'civiclens-mini-zone-line';

export function IssueMiniMap({
  publicLat,
  publicLng,
  locality,
  severity,
}: IssueMiniMapProps) {
  const { theme } = useTheme();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import('maplibre-gl').Map | null>(null);
  const markerRef = useRef<import('maplibre-gl').Marker | null>(null);
  const initialThemeRef = useRef(theme);
  const prevThemeRef = useRef(theme);
  const isFirstStyleRef = useRef(true);

  const [mapReady, setMapReady] = useState(false);
  const [mapStyle, setMapStyle] = useState<MapStyleId>(() =>
    theme === 'dark' ? 'dark' : 'street'
  );
  const [tilesOffline, setTilesOffline] = useState(false);

  const attachZoneLayer = useCallback((force = false) => {
    const map = mapRef.current;
    if (!map || (!force && !map.isStyleLoaded())) return;

    const geojson = {
      type: 'FeatureCollection' as const,
      features: [createCirclePolygonGeoJson(publicLng, publicLat, 200, 48)],
    };

    const existing = map.getSource(MINI_ZONE_SOURCE) as
      | import('maplibre-gl').GeoJSONSource
      | undefined;

    if (existing) {
      existing.setData(geojson as unknown as Parameters<typeof existing.setData>[0]);
      return;
    }

    map.addSource(MINI_ZONE_SOURCE, {
      type: 'geojson',
      data: geojson as unknown as import('maplibre-gl').GeoJSONSourceSpecification['data'],
    });

    map.addLayer({
      id: MINI_ZONE_FILL,
      type: 'fill',
      source: MINI_ZONE_SOURCE,
      paint: {
        'fill-color': '#0D9488',
        'fill-opacity': 0.18,
      },
    });

    map.addLayer({
      id: MINI_ZONE_LINE,
      type: 'line',
      source: MINI_ZONE_SOURCE,
      paint: {
        'line-color': '#0D9488',
        'line-width': 2,
        'line-dasharray': [4, 3],
      },
    });
  }, [publicLat, publicLng]);

  useEffect(() => {
    let cancelled = false;
    let resizeTimer: ReturnType<typeof setTimeout> | undefined;

    async function initMiniMap() {
      const container = containerRef.current;
      if (!container) return;

      const maplibregl = await loadMapLibre();
      if (cancelled || !containerRef.current || mapRef.current) return;

      const startStyle: MapStyleId =
        initialThemeRef.current === 'dark' ? 'dark' : 'street';
      let errorCount = 0;

      const map = new maplibregl.Map({
        container: containerRef.current,
        style: getMapStyleInput(startStyle),
        center: [publicLng, publicLat],
        zoom: 14.5,
        maxZoom: 18,
        scrollZoom: false,
        attributionControl: { compact: true },
      });

      map.on('style.load', () => {
        if (cancelled) return;
        errorCount = 0;
        setTilesOffline(false);
        attachZoneLayer(true);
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

      const el = document.createElement('div');
      el.className = 'civiclens-pin-icon';
      el.innerHTML = buildAnimatedPinHtml(getSeverityColorHex(severity), 30, {
        pulse: severity === 'High',
      });

      const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' })
        .setLngLat([publicLng, publicLat])
        .setPopup(
          new maplibregl.Popup({ offset: 34, closeButton: false }).setHTML(
            `<div class="civic-popup-body" style="min-width:190px; font-size:11px; font-weight:600;">Generalized public zone (~200m)</div>`
          )
        )
        .addTo(map);

      mapRef.current = map;
      markerRef.current = marker;
      setMapReady(true);

      resizeTimer = setTimeout(() => {
        map.resize();
      }, 150);
    }

    void initMiniMap();

    return () => {
      cancelled = true;
      if (resizeTimer !== undefined) clearTimeout(resizeTimer);
      markerRef.current?.remove();
      markerRef.current = null;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      isFirstStyleRef.current = true;
      setMapReady(false);
    };
  }, [publicLat, publicLng, severity, attachZoneLayer]);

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

  return (
    <div className="relative isolate z-0 overflow-hidden rounded-[16px] border border-slate-300/70 bg-white/60 dark:border-slate-700/70 dark:bg-slate-900">
      <div className="relative">
        <div
          ref={containerRef}
          className="civic-map-grid h-64 w-full sm:h-72"
          role="region"
          aria-label={`Generalized public map near ${locality}`}
        />

        <div className="pointer-events-none absolute right-2.5 top-2.5 z-10 flex flex-col items-end gap-1.5">
          <MapStyleSwitcher value={mapStyle} onChange={setMapStyle} compact />
          {tilesOffline && (
            <div className="pointer-events-auto inline-flex items-center gap-1 rounded-full border border-civic-amber-border bg-civic-amber-bg/95 px-2.5 py-0.5 text-[10px] font-semibold text-civic-amber dark:border-amber-500/40 dark:bg-amber-950/90 dark:text-amber-300">
              <WifiOff className="h-3 w-3" aria-hidden="true" />
              <span>Offline grid</span>
            </div>
          )}
        </div>

        <div className="pointer-events-none absolute bottom-8 right-2.5 z-10">
          <MapZoomHud
            onZoomIn={() => mapRef.current?.zoomIn()}
            onZoomOut={() => mapRef.current?.zoomOut()}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-300/70 bg-white/75 px-3.5 py-2.5 text-xs text-slate-700 dark:border-slate-700/70 dark:bg-slate-900/90 dark:text-slate-300">
        <span className="inline-flex items-center gap-1.5 font-medium text-teal-800 dark:text-teal-300">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Generalized ~200m zone — exact pin kept private</span>
        </span>
        <span className="font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-400">
          {publicLat.toFixed(4)}° N, {publicLng.toFixed(4)}° E
        </span>
      </div>
    </div>
  );
}
