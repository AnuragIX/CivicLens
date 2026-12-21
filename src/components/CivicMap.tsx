'use client';

import 'leaflet/dist/leaflet.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import { WifiOff } from 'lucide-react';
import {
  buildPinSvgMarkup,
  escapeHtml,
  getSeverityColorHex,
} from '@/lib/format';
import type { PublicCivicReport } from '@/lib/types';

interface CivicMapProps {
  reports: PublicCivicReport[];
  className?: string;
  outerClassName?: string;
}

const DEFAULT_INDIA_CENTER: [number, number] = [23.6, 82.8];
const PRIVACY_ZONE_TOOLTIP =
  'Generalized public zone (~200m) to protect reporter privacy.';

export function CivicMap({
  reports,
  className = 'h-[440px]',
  outerClassName = '',
}: CivicMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import('leaflet').Map | null>(null);
  const layerGroupRef = useRef<import('leaflet').LayerGroup | null>(null);
  const leafletRef = useRef<typeof import('leaflet') | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [tilesOffline, setTilesOffline] = useState(false);

  // Strictly safeguard: render only APPROVED reports using generalized public coordinates
  const approvedReports = useMemo(
    () =>
      reports.filter(
        (report) =>
          report.status === 'APPROVED' &&
          Number.isFinite(report.public_lat) &&
          Number.isFinite(report.public_lng)
      ),
    [reports]
  );

  // Initialize Leaflet dynamically on client mount only
  useEffect(() => {
    let cancelled = false;
    let resizeTimer: ReturnType<typeof setTimeout> | undefined;

    async function initMap() {
      const container = containerRef.current;
      if (!container) return;

      const L = await import('leaflet');
      if (cancelled || !containerRef.current) return;

      // Guard against React Strict Mode double-mount on the same container node
      const containerEl = containerRef.current as HTMLDivElement & {
        _leaflet_id?: number;
      };
      if (containerEl._leaflet_id || mapRef.current) {
        return;
      }

      leafletRef.current = L;
      const map = L.map(containerEl, {
        center: DEFAULT_INDIA_CENTER,
        zoom: 5,
        scrollWheelZoom: false,
        zoomControl: true,
      });

      const tileLayer = L.tileLayer(
        'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
        {
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
          maxZoom: 19,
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
      const layerGroup = L.layerGroup().addTo(map);

      mapRef.current = map;
      layerGroupRef.current = layerGroup;
      setMapReady(true);

      resizeTimer = setTimeout(() => {
        map.invalidateSize();
      }, 150);
    }

    void initMap();

    return () => {
      cancelled = true;
      if (resizeTimer !== undefined) {
        clearTimeout(resizeTimer);
      }
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      layerGroupRef.current = null;
      leafletRef.current = null;
      setMapReady(false);
    };
  }, []);

  // Re-render pins and ~200m privacy circles whenever filtered approved reports change
  useEffect(() => {
    const map = mapRef.current;
    const layerGroup = layerGroupRef.current;
    const L = leafletRef.current;
    if (!mapReady || !map || !layerGroup || !L) return;

    layerGroup.clearLayers();

    if (approvedReports.length === 0) {
      map.setView(DEFAULT_INDIA_CENTER, 5, { animate: false });
      return;
    }

    const bounds: [number, number][] = [];

    for (const report of approvedReports) {
      const lat = report.public_lat;
      const lng = report.public_lng;
      const colorHex = getSeverityColorHex(report.severity);
      bounds.push([lat, lng]);

      const privacyCircle = L.circle([lat, lng], {
        radius: 200,
        color: colorHex,
        weight: 1.5,
        opacity: 0.55,
        fillColor: colorHex,
        fillOpacity: 0.14,
      });
      privacyCircle.bindTooltip(PRIVACY_ZONE_TOOLTIP, {
        direction: 'top',
        sticky: true,
      });
      privacyCircle.addTo(layerGroup);

      const icon = L.divIcon({
        className: 'civiclens-pin-icon',
        html: buildPinSvgMarkup(colorHex, 30),
        iconSize: [30, 38],
        iconAnchor: [15, 36],
        popupAnchor: [0, -32],
      });

      const safeTitle = escapeHtml(report.title);
      const safeCategory = escapeHtml(report.category);
      const safeLocality = escapeHtml(report.locality);
      const safeTrackingId = escapeHtml(report.tracking_id);
      const safeHref = `/issue/${encodeURIComponent(report.tracking_id)}`;
      const safeSeverity = escapeHtml(report.severity);

      const popupHtml = `
        <div style="padding:12px 14px; font-family:inherit; color:#0F172A;">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:6px;">
            <span style="display:inline-flex; align-items:center; gap:4px; border:1px solid #99F6E4; background:#F0FDFA; color:#0D9488; border-radius:999px; padding:2px 8px; font-size:10px; font-weight:700;">
              &#10003; Human Verified
            </span>
            <span style="font-size:10px; font-weight:600; color:${colorHex};">${safeSeverity}</span>
          </div>
          <div style="font-size:13px; font-weight:700; line-height:1.35; margin-bottom:4px;">${safeTitle}</div>
          <div style="font-size:11px; font-weight:600; color:#1E3A5F; margin-bottom:2px;">${safeCategory}</div>
          <div style="font-size:11px; color:#475569; margin-bottom:8px;">${safeLocality}</div>
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; border-top:1px solid #E2E8F0; padding-top:8px;">
            <span style="font-family:monospace; font-size:10px; color:#64748B;">${safeTrackingId}</span>
            <a href="${safeHref}" style="display:inline-flex; align-items:center; border-radius:6px; background:#1E3A5F; color:#FFFFFF; font-size:11px; font-weight:600; padding:5px 10px; text-decoration:none;">
              Inspect &rarr;
            </a>
          </div>
        </div>
      `;

      const marker = L.marker([lat, lng], { icon, title: report.title });
      marker.bindPopup(popupHtml, { maxWidth: 280 });
      marker.addTo(layerGroup);
    }

    if (bounds.length === 1 && bounds[0]) {
      map.setView(bounds[0], 15, { animate: false });
    } else if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [44, 44], maxZoom: 14, animate: false });
    }

    const timer = setTimeout(() => map.invalidateSize(), 100);
    return () => clearTimeout(timer);
  }, [approvedReports, mapReady]);

  return (
    <div
      className={`relative isolate z-0 flex flex-col overflow-hidden rounded-[28px] border border-civic-border bg-civic-surface shadow-sm ${outerClassName}`}
    >
      <div
        ref={containerRef}
        className={`civic-map-grid w-full ${className}`}
        role="region"
        aria-label="Generalized public map of human-verified civic issues"
      />

      {/* Legend bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-civic-border bg-civic-surface px-3.5 py-2 text-[11px] text-civic-muted">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-civic-crimson" aria-hidden="true" />
            High
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-civic-amber" aria-hidden="true" />
            Medium
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-civic-teal" aria-hidden="true" />
            Low
          </span>
        </div>
        <span className="text-civic-subtle">
          Circles mark ~200m generalized public zones
        </span>
      </div>

      {tilesOffline && (
        <div className="pointer-events-none absolute right-3 top-3 z-[500] inline-flex items-center gap-1.5 rounded-full border border-civic-amber-border bg-civic-amber-bg/95 px-2.5 py-1 text-[11px] font-semibold text-civic-amber shadow-sm">
          <WifiOff className="h-3 w-3" aria-hidden="true" />
          <span>Offline grid active</span>
        </div>
      )}
    </div>
  );
}
