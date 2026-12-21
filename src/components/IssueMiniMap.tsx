'use client';

import 'leaflet/dist/leaflet.css';
import { useEffect, useRef, useState } from 'react';
import { ShieldCheck, WifiOff } from 'lucide-react';
import { buildPinSvgMarkup, getSeverityColorHex } from '@/lib/format';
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
  const [tilesOffline, setTilesOffline] = useState(false);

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

      const colorHex = getSeverityColorHex(severity);
      const map = L.map(containerEl, {
        center: [publicLat, publicLng],
        zoom: 15,
        scrollWheelZoom: false,
        zoomControl: true,
      });

      const tileLayer = L.tileLayer(
        'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
        {
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
          maxZoom: 18,
        }
      );

      let errorCount = 0;
      tileLayer.on('tileerror', () => {
        errorCount += 1;
        if (!cancelled && errorCount >= 2) {
          setTilesOffline(true);
        }
      });
      tileLayer.on('tileload', () => {
        if (!cancelled) {
          setTilesOffline(false);
        }
      });

      tileLayer.addTo(map);

      L.circle([publicLat, publicLng], {
        radius: 200,
        color: colorHex,
        weight: 2,
        opacity: 0.7,
        fillColor: colorHex,
        fillOpacity: 0.16,
      })
        .bindTooltip(PRIVACY_ZONE_TOOLTIP, { direction: 'top', sticky: true })
        .addTo(map);

      const icon = L.divIcon({
        className: 'civiclens-pin-icon',
        html: buildPinSvgMarkup(colorHex, 30),
        iconSize: [30, 38],
        iconAnchor: [15, 36],
      });

      L.marker([publicLat, publicLng], {
        icon,
        title: `${locality} (generalized public zone)`,
      })
        .bindTooltip(PRIVACY_ZONE_TOOLTIP, { direction: 'top' })
        .addTo(map);

      mapRef.current = map;

      resizeTimer = setTimeout(() => {
        map.invalidateSize();
      }, 150);
    }

    void initMiniMap();

    return () => {
      cancelled = true;
      if (resizeTimer !== undefined) {
        clearTimeout(resizeTimer);
      }
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [publicLat, publicLng, locality, severity]);

  return (
    <div className="relative isolate z-0 overflow-hidden rounded-xl border border-civic-border bg-civic-surface">
      <div
        ref={containerRef}
        className="civic-map-grid h-64 w-full sm:h-72"
        role="region"
        aria-label={`Generalized public map near ${locality}`}
      />
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-civic-border bg-civic-canvas px-3.5 py-2.5 text-xs text-civic-muted">
        <span className="inline-flex items-center gap-1.5 font-medium text-civic-teal">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Generalized ~200m zone — exact pin kept private</span>
        </span>
        <span className="font-mono text-[11px] tabular-nums text-civic-subtle">
          {publicLat.toFixed(4)}° N, {publicLng.toFixed(4)}° E
        </span>
      </div>
      {tilesOffline && (
        <div className="pointer-events-none absolute right-3 top-3 z-[500] inline-flex items-center gap-1.5 rounded-full border border-civic-amber-border bg-civic-amber-bg/95 px-2.5 py-1 text-[11px] font-semibold text-civic-amber">
          <WifiOff className="h-3 w-3" aria-hidden="true" />
          <span>Offline grid</span>
        </div>
      )}
    </div>
  );
}
