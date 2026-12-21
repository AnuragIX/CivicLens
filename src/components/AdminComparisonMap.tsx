'use client';

import 'leaflet/dist/leaflet.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { MapStyleSwitcher, MapZoomHud } from '@/components/MapHud';
import { buildAnimatedPinHtml } from '@/lib/format';
import { createLeafletTileLayer, type MapStyleId } from '@/lib/mapTiles';

interface AdminComparisonMapProps {
  exactLat: number;
  exactLng: number;
  publicLat: number;
  publicLng: number;
  trackingId: string;
}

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
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import('leaflet').Map | null>(null);
  const tileLayerRef = useRef<import('leaflet').TileLayer | null>(null);
  const leafletRef = useRef<typeof import('leaflet') | null>(null);

  const [mapReady, setMapReady] = useState(false);
  const [mapStyle, setMapStyle] = useState<MapStyleId>('voyager');
  const [tilesOffline, setTilesOffline] = useState(false);

  const offsetMeters = useMemo(
    () => Math.round(haversineMeters(exactLat, exactLng, publicLat, publicLng)),
    [exactLat, exactLng, publicLat, publicLng]
  );

  const attachTileLayer = useCallback((styleId: MapStyleId) => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!map || !L) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const nextLayer = createLeafletTileLayer(L, styleId);
    let errorCount = 0;
    nextLayer.on('tileerror', () => {
      errorCount += 1;
      if (errorCount >= 2) setTilesOffline(true);
    });
    nextLayer.on('tileload', () => setTilesOffline(false));

    nextLayer.addTo(map);
    nextLayer.bringToBack();
    tileLayerRef.current = nextLayer;
  }, []);

  useEffect(() => {
    let cancelled = false;
    let resizeTimer: ReturnType<typeof setTimeout> | undefined;

    async function initMap() {
      const container = containerRef.current;
      if (!container) return;

      const L = await import('leaflet');
      if (cancelled || !containerRef.current) return;

      const containerEl = containerRef.current as HTMLDivElement & {
        _leaflet_id?: number;
      };
      if (containerEl._leaflet_id || mapRef.current) return;

      leafletRef.current = L;
      const map = L.map(containerEl, {
        center: [publicLat, publicLng],
        zoom: 15,
        scrollWheelZoom: false,
        zoomControl: false,
      });

      mapRef.current = map;
      attachTileLayer('voyager');

      const publicCircle = L.circle([publicLat, publicLng], {
        radius: 200,
        color: '#0D9488',
        weight: 2,
        dashArray: '5 5',
        opacity: 0.85,
        fillColor: '#0D9488',
        fillOpacity: 0.16,
      })
        .bindTooltip('Public Generalized Zone (~200m)', {
          direction: 'top',
          sticky: true,
        })
        .addTo(map);

      // Animated dashed privacy offset vector connector
      L.polyline(
        [
          [exactLat, exactLng],
          [publicLat, publicLng],
        ],
        {
          color: '#0F172A',
          weight: 2,
          dashArray: '5 5',
          opacity: 0.8,
          className: 'civic-offset-line',
        }
      ).addTo(map);

      L.circleMarker([publicLat, publicLng], {
        radius: 5,
        color: '#FFFFFF',
        weight: 1.5,
        fillColor: '#0D9488',
        fillOpacity: 1,
      })
        .bindTooltip('Public zone center point', { direction: 'top' })
        .addTo(map);

      const exactIcon = L.divIcon({
        className: 'civiclens-pin-icon',
        html: buildAnimatedPinHtml('#DC2626', 28, { pulse: true }),
        iconSize: [28, 36],
        iconAnchor: [14, 34],
      });

      L.marker([exactLat, exactLng], {
        icon: exactIcon,
        title: `${trackingId} exact private location`,
      })
        .bindTooltip('Exact Location — Private to Moderators', {
          direction: 'top',
        })
        .addTo(map);

      const bounds = publicCircle.getBounds().extend([exactLat, exactLng]);
      map.fitBounds(bounds, { padding: [26, 26], maxZoom: 16, animate: false });

      setMapReady(true);
      resizeTimer = setTimeout(() => {
        map.invalidateSize();
      }, 150);
    }

    void initMap();

    return () => {
      cancelled = true;
      if (resizeTimer !== undefined) clearTimeout(resizeTimer);
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      tileLayerRef.current = null;
      leafletRef.current = null;
      setMapReady(false);
    };
  }, [exactLat, exactLng, publicLat, publicLng, trackingId, attachTileLayer]);

  useEffect(() => {
    if (!mapReady) return;
    attachTileLayer(mapStyle);
  }, [mapStyle, mapReady, attachTileLayer]);

  return (
    <div className="space-y-2.5">
      <div className="relative isolate z-0 overflow-hidden rounded-[16px] border border-slate-300/70 bg-white/60">
        <div
          ref={containerRef}
          className="civic-map-grid h-56 w-full"
          role="region"
          aria-label={`Moderator privacy comparison map for ${trackingId}`}
        />

        <div className="pointer-events-none absolute left-2 top-2 z-[450]">
          <MapZoomHud
            dark={mapStyle === 'dark'}
            compact
            onZoomIn={() => mapRef.current?.zoomIn()}
            onZoomOut={() => mapRef.current?.zoomOut()}
          />
        </div>

        <div className="pointer-events-none absolute right-2 top-2 z-[450] flex flex-col items-end gap-1.5">
          <MapStyleSwitcher value={mapStyle} onChange={setMapStyle} compact />
          {tilesOffline && (
            <div className="pointer-events-auto inline-flex items-center gap-1 rounded-full border border-civic-amber-border bg-civic-amber-bg/95 px-2.5 py-0.5 text-[10px] font-semibold text-civic-amber">
              <WifiOff className="h-3 w-3" aria-hidden="true" />
              <span>Offline grid</span>
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-2 text-[11px] sm:grid-cols-2">
        <div className="rounded-lg border border-civic-crimson-border/70 bg-civic-crimson-bg/60 px-2.5 py-2">
          <div className="flex items-center gap-1.5 font-semibold text-civic-crimson">
            <span className="h-2 w-2 rounded-full bg-civic-crimson" aria-hidden="true" />
            <span>Exact (Private Only)</span>
          </div>
          <div className="mt-0.5 font-mono tabular-nums text-civic-ink">
            {exactLat.toFixed(5)}°, {exactLng.toFixed(5)}°
          </div>
        </div>

        <div className="rounded-lg border border-civic-teal-border bg-civic-teal-bg/70 px-2.5 py-2">
          <div className="flex items-center justify-between gap-1 font-semibold text-civic-teal">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-civic-teal" aria-hidden="true" />
              <span>Public (~200m Zone)</span>
            </span>
            <span className="font-mono text-[10px] tabular-nums">
              Δ {offsetMeters}m
            </span>
          </div>
          <div className="mt-0.5 font-mono tabular-nums text-civic-ink">
            {publicLat.toFixed(5)}°, {publicLng.toFixed(5)}°
          </div>
        </div>
      </div>
    </div>
  );
}
