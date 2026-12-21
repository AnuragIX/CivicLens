'use client';

import 'maplibre-gl/dist/maplibre-gl.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { MapStyleSwitcher, MapZoomHud } from '@/components/MapHud';
import { useTheme } from '@/components/ThemeProvider';
import { buildAnimatedPinHtml } from '@/lib/format';
import { loadMapLibre } from '@/lib/loadMapLibre';
import {
  createCirclePolygonGeoJson,
  createOffsetLineGeoJson,
  getMapStyleInput,
  type MapStyleId,
} from '@/lib/mapTiles';

interface AdminComparisonMapProps {
  exactLat: number;
  exactLng: number;
  publicLat: number;
  publicLng: number;
  trackingId: string;
}

const COMPARE_ZONE_SOURCE = 'civiclens-compare-zone';
const COMPARE_ZONE_FILL = 'civiclens-compare-zone-fill';
const COMPARE_ZONE_LINE = 'civiclens-compare-zone-line';
const COMPARE_VECTOR_SOURCE = 'civiclens-compare-vector';
const COMPARE_VECTOR_LINE = 'civiclens-compare-vector-line';

function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function AdminComparisonMap({
  exactLat,
  exactLng,
  publicLat,
  publicLng,
  trackingId,
}: AdminComparisonMapProps) {
  const { theme } = useTheme();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import('maplibre-gl').Map | null>(null);
  const exactMarkerRef = useRef<import('maplibre-gl').Marker | null>(null);
  const publicDotRef = useRef<import('maplibre-gl').Marker | null>(null);
  const initialThemeRef = useRef(theme);
  const prevThemeRef = useRef(theme);
  const isFirstStyleRef = useRef(true);

  const [mapReady, setMapReady] = useState(false);
  const [mapStyle, setMapStyle] = useState<MapStyleId>(() =>
    theme === 'dark' ? 'dark' : 'street'
  );
  const [tilesOffline, setTilesOffline] = useState(false);
  const mapStyleRef = useRef<MapStyleId>(mapStyle);

  useEffect(() => {
    mapStyleRef.current = mapStyle;
  }, [mapStyle]);

  const offsetMeters = useMemo(
    () => Math.round(haversineMeters(exactLat, exactLng, publicLat, publicLng)),
    [exactLat, exactLng, publicLat, publicLng]
  );

  const attachCompareLayers = useCallback((force = false) => {
    const map = mapRef.current;
    if (!map || (!force && !map.isStyleLoaded())) return;

    const zoneData = {
      type: 'FeatureCollection' as const,
      features: [createCirclePolygonGeoJson(publicLng, publicLat, 200, 48)],
    };
    const vectorData = createOffsetLineGeoJson(
      exactLng,
      exactLat,
      publicLng,
      publicLat
    );

    const existingZone = map.getSource(COMPARE_ZONE_SOURCE) as
      | import('maplibre-gl').GeoJSONSource
      | undefined;
    if (existingZone) {
      existingZone.setData(
        zoneData as unknown as Parameters<typeof existingZone.setData>[0]
      );
    } else {
      map.addSource(COMPARE_ZONE_SOURCE, {
        type: 'geojson',
        data: zoneData as unknown as import('maplibre-gl').GeoJSONSourceSpecification['data'],
      });
      map.addLayer({
        id: COMPARE_ZONE_FILL,
        type: 'fill',
        source: COMPARE_ZONE_SOURCE,
        paint: {
          'fill-color': '#0D9488',
          'fill-opacity': 0.18,
        },
      });
      map.addLayer({
        id: COMPARE_ZONE_LINE,
        type: 'line',
        source: COMPARE_ZONE_SOURCE,
        paint: {
          'line-color': '#0D9488',
          'line-width': 2,
          'line-dasharray': [4, 3],
        },
      });
    }

    const existingVector = map.getSource(COMPARE_VECTOR_SOURCE) as
      | import('maplibre-gl').GeoJSONSource
      | undefined;
    if (existingVector) {
      existingVector.setData(
        vectorData as unknown as Parameters<typeof existingVector.setData>[0]
      );
    } else {
      map.addSource(COMPARE_VECTOR_SOURCE, {
        type: 'geojson',
        data: vectorData as unknown as import('maplibre-gl').GeoJSONSourceSpecification['data'],
      });
      map.addLayer({
        id: COMPARE_VECTOR_LINE,
        type: 'line',
        source: COMPARE_VECTOR_SOURCE,
        paint: {
          'line-color': mapStyleRef.current === 'dark' ? '#E2E8F0' : '#0F172A',
          'line-width': 2,
          'line-dasharray': [3, 3],
          'line-opacity': 0.85,
        },
      });
    }
  }, [exactLat, exactLng, publicLat, publicLng]);

  useEffect(() => {
    let cancelled = false;
    let resizeTimer: ReturnType<typeof setTimeout> | undefined;

    async function initMap() {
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
        // MapLibre strictly uses [lng, lat]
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
        attachCompareLayers(true);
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

      // Teal public zone center dot
      const dotEl = document.createElement('div');
      dotEl.style.width = '11px';
      dotEl.style.height = '11px';
      dotEl.style.borderRadius = '9999px';
      dotEl.style.backgroundColor = '#0D9488';
      dotEl.style.border = '2px solid #FFFFFF';
      dotEl.style.boxShadow = '0 2px 6px rgba(15,23,42,0.35)';
      dotEl.title = 'Public zone center point';

      const publicDot = new maplibregl.Marker({
        element: dotEl,
        anchor: 'center',
      })
        .setLngLat([publicLng, publicLat])
        .addTo(map);

      // Crimson exact private pin
      const exactEl = document.createElement('div');
      exactEl.className = 'civiclens-pin-icon';
      exactEl.innerHTML = buildAnimatedPinHtml('#DC2626', 28, { pulse: true });
      exactEl.title = `${trackingId} exact private location`;

      const exactMarker = new maplibregl.Marker({
        element: exactEl,
        anchor: 'bottom',
      })
        .setLngLat([exactLng, exactLat])
        .addTo(map);

      const bounds = new maplibregl.LngLatBounds();
      const zonePoly = createCirclePolygonGeoJson(publicLng, publicLat, 200, 16);
      for (const coord of zonePoly.geometry.coordinates[0] ?? []) {
        bounds.extend(coord);
      }
      bounds.extend([exactLng, exactLat]);
      map.fitBounds(bounds, { padding: 30, maxZoom: 15.5, duration: 0 });

      mapRef.current = map;
      exactMarkerRef.current = exactMarker;
      publicDotRef.current = publicDot;
      setMapReady(true);

      resizeTimer = setTimeout(() => {
        map.resize();
      }, 150);
    }

    void initMap();

    return () => {
      cancelled = true;
      if (resizeTimer !== undefined) clearTimeout(resizeTimer);
      exactMarkerRef.current?.remove();
      exactMarkerRef.current = null;
      publicDotRef.current?.remove();
      publicDotRef.current = null;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      isFirstStyleRef.current = true;
      setMapReady(false);
    };
  }, [exactLat, exactLng, publicLat, publicLng, trackingId, attachCompareLayers]);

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
    <div className="space-y-2.5">
      <div className="relative isolate z-0 overflow-hidden rounded-[16px] border border-slate-300/70 bg-white/60 dark:border-slate-700/70 dark:bg-slate-900">
        <div
          ref={containerRef}
          className="civic-map-grid h-56 w-full"
          role="region"
          aria-label={`Moderator privacy comparison map for ${trackingId}`}
        />

        <div className="pointer-events-none absolute right-2 top-2 z-10 flex flex-col items-end gap-1.5">
          <MapStyleSwitcher value={mapStyle} onChange={setMapStyle} compact />
          {tilesOffline && (
            <div className="pointer-events-auto inline-flex items-center gap-1 rounded-full border border-civic-amber-border bg-civic-amber-bg/95 px-2.5 py-0.5 text-[10px] font-semibold text-civic-amber dark:border-amber-500/40 dark:bg-amber-950/90 dark:text-amber-300">
              <WifiOff className="h-3 w-3" aria-hidden="true" />
              <span>Offline grid</span>
            </div>
          )}
        </div>

        <div className="pointer-events-none absolute bottom-7 right-2 z-10">
          <MapZoomHud
            onZoomIn={() => mapRef.current?.zoomIn()}
            onZoomOut={() => mapRef.current?.zoomOut()}
          />
        </div>
      </div>

      <div className="grid gap-2 text-[11px] sm:grid-cols-2">
        <div className="rounded-lg border border-civic-crimson-border/70 bg-civic-crimson-bg/60 px-2.5 py-2 dark:border-red-500/35 dark:bg-red-950/35">
          <div className="flex items-center gap-1.5 font-semibold text-civic-crimson dark:text-red-400">
            <span className="h-2 w-2 rounded-full bg-civic-crimson" aria-hidden="true" />
            <span>Exact (Private Only)</span>
          </div>
          <div className="mt-0.5 font-mono tabular-nums text-civic-ink dark:text-slate-100">
            {exactLat.toFixed(5)}°, {exactLng.toFixed(5)}°
          </div>
        </div>

        <div className="rounded-lg border border-civic-teal-border bg-civic-teal-bg/70 px-2.5 py-2 dark:border-teal-500/35 dark:bg-teal-950/35">
          <div className="flex items-center justify-between gap-1 font-semibold text-teal-800 dark:text-teal-300">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-civic-teal" aria-hidden="true" />
              <span>Public (~200m Zone)</span>
            </span>
            <span className="font-mono text-[10px] tabular-nums">
              Δ {offsetMeters}m
            </span>
          </div>
          <div className="mt-0.5 font-mono tabular-nums text-civic-ink dark:text-slate-100">
            {publicLat.toFixed(5)}°, {publicLng.toFixed(5)}°
          </div>
        </div>
      </div>
    </div>
  );
}
