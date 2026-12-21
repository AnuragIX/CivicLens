'use client';

import 'leaflet/dist/leaflet.css';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ShieldCheck, WifiOff } from 'lucide-react';
import { MapStyleSwitcher, MapZoomHud } from '@/components/MapHud';
import { buildAnimatedPinHtml, getSeverityColorHex } from '@/lib/format';
import { createLeafletTileLayer, type MapStyleId } from '@/lib/mapTiles';
import type { ReportSeverity } from '@/lib/types';

interface IssueMiniMapProps {
  publicLat: number;
  publicLng: number;
  locality: string;
  severity: ReportSeverity;
}

const PRIVACY_ZONE_TOOLTIP =
  'Generalized public zone (~200m) to protect reporter privacy.';

export function IssueMiniMap({
  publicLat,
  publicLng,
  locality,
  severity,
}: IssueMiniMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import('leaflet').Map | null>(null);
  const tileLayerRef = useRef<import('leaflet').TileLayer | null>(null);
  const leafletRef = useRef<typeof import('leaflet') | null>(null);

  const [mapReady, setMapReady] = useState(false);
  const [mapStyle, setMapStyle] = useState<MapStyleId>('voyager');
  const [tilesOffline, setTilesOffline] = useState(false);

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

    async function initMiniMap() {
      const container = containerRef.current;
      if (!container) return;

      const L = await import('leaflet');
      if (cancelled || !containerRef.current) return;

      const containerEl = containerRef.current as HTMLDivElement & {
        _leaflet_id?: number;
      };
      if (containerEl._leaflet_id || mapRef.current) return;

      leafletRef.current = L;
      const colorHex = getSeverityColorHex(severity);
      const map = L.map(containerEl, {
        center: [publicLat, publicLng],
        zoom: 15,
        scrollWheelZoom: false,
        zoomControl: false,
      });

      mapRef.current = map;
      attachTileLayer('voyager');

      L.circle([publicLat, publicLng], {
        radius: 200,
        color: '#0D9488',
        weight: 2,
        dashArray: '5 5',
        opacity: 0.85,
        fillColor: '#0D9488',
        fillOpacity: 0.16,
      })
        .bindTooltip(PRIVACY_ZONE_TOOLTIP, { direction: 'top', sticky: true })
        .addTo(map);

      const icon = L.divIcon({
        className: 'civiclens-pin-icon',
        html: buildAnimatedPinHtml(colorHex, 30, {
          pulse: severity === 'High',
        }),
        iconSize: [30, 38],
        iconAnchor: [15, 36],
      });

      L.marker([publicLat, publicLng], {
        icon,
        title: `${locality} (generalized public zone)`,
      })
        .bindTooltip(PRIVACY_ZONE_TOOLTIP, { direction: 'top' })
        .addTo(map);

      setMapReady(true);

      resizeTimer = setTimeout(() => {
        map.invalidateSize();
      }, 150);
    }

    void initMiniMap();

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
  }, [publicLat, publicLng, locality, severity, attachTileLayer]);

  useEffect(() => {
    if (!mapReady) return;
    attachTileLayer(mapStyle);
  }, [mapStyle, mapReady, attachTileLayer]);

  return (
    <div className="relative isolate z-0 overflow-hidden rounded-[16px] border border-slate-300/70 bg-white/60">
      <div
        ref={containerRef}
        className="civic-map-grid h-64 w-full sm:h-72"
        role="region"
        aria-label={`Generalized public map near ${locality}`}
      />

      <div className="pointer-events-none absolute left-2.5 top-2.5 z-[450]">
        <MapZoomHud
          dark={mapStyle === 'dark'}
          compact
          onZoomIn={() => mapRef.current?.zoomIn()}
          onZoomOut={() => mapRef.current?.zoomOut()}
        />
      </div>

      <div className="pointer-events-none absolute right-2.5 top-2.5 z-[450] flex flex-col items-end gap-1.5">
        <MapStyleSwitcher value={mapStyle} onChange={setMapStyle} compact />
        {tilesOffline && (
          <div className="pointer-events-auto inline-flex items-center gap-1 rounded-full border border-civic-amber-border bg-civic-amber-bg/95 px-2.5 py-0.5 text-[10px] font-semibold text-civic-amber">
            <WifiOff className="h-3 w-3" aria-hidden="true" />
            <span>Offline grid</span>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-300/70 bg-white/75 px-3.5 py-2.5 text-xs text-slate-700">
        <span className="inline-flex items-center gap-1.5 font-medium text-teal-800">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Generalized ~200m zone — exact pin kept private</span>
        </span>
        <span className="font-mono text-[11px] tabular-nums text-slate-600">
          {publicLat.toFixed(4)}° N, {publicLng.toFixed(4)}° E
        </span>
      </div>
    </div>
  );
}
