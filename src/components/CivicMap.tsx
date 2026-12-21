'use client';

import 'leaflet/dist/leaflet.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { MapStyleSwitcher, MapZoomHud } from '@/components/MapHud';
import {
  buildAnimatedPinHtml,
  escapeHtml,
  getSeverityColorHex,
} from '@/lib/format';
import {
  createLeafletTileLayer,
  sanitizeImageSrcForPopup,
  type MapStyleId,
} from '@/lib/mapTiles';
import type { PublicCivicReport } from '@/lib/types';

export interface MapFocusRequest {
  trackingId: string;
  nonce: number;
}

interface CivicMapProps {
  reports: PublicCivicReport[];
  hoveredTrackingId?: string | null;
  focusRequest?: MapFocusRequest | null;
  className?: string;
  outerClassName?: string;
}

const DEFAULT_INDIA_CENTER: [number, number] = [23.6, 82.8];
const ASSAM_LOCAL_CENTER: [number, number] = [26.32, 91.68];
const PRIVACY_ZONE_TOOLTIP =
  'Generalized public zone (~200m) to protect reporter privacy.';

export function CivicMap({
  reports,
  hoveredTrackingId = null,
  focusRequest = null,
  className = 'h-[440px]',
  outerClassName = '',
}: CivicMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import('leaflet').Map | null>(null);
  const tileLayerRef = useRef<import('leaflet').TileLayer | null>(null);
  const layerGroupRef = useRef<import('leaflet').LayerGroup | null>(null);
  const leafletRef = useRef<typeof import('leaflet') | null>(null);
  const markersByIdRef = useRef<Map<string, import('leaflet').Marker>>(new Map());
  const circlesByIdRef = useRef<Map<string, import('leaflet').Circle>>(new Map());
  const reportsByIdRef = useRef<Map<string, PublicCivicReport>>(new Map());

  const [mapReady, setMapReady] = useState(false);
  const [mapStyle, setMapStyle] = useState<MapStyleId>('voyager');
  const [tilesOffline, setTilesOffline] = useState(false);

  const isDark = mapStyle === 'dark';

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

  const attachTileLayer = useCallback(
    (styleId: MapStyleId) => {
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
        if (errorCount >= 2) {
          setTilesOffline(true);
        }
      });
      nextLayer.on('tileload', () => {
        setTilesOffline(false);
      });

      nextLayer.addTo(map);
      nextLayer.bringToBack();
      tileLayerRef.current = nextLayer;
    },
    []
  );

  // Initialize Leaflet dynamically on client mount only
  useEffect(() => {
    let cancelled = false;
    let resizeTimer: ReturnType<typeof setTimeout> | undefined;
    const markersMap = markersByIdRef.current;
    const circlesMap = circlesByIdRef.current;
    const reportsMap = reportsByIdRef.current;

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
        center: DEFAULT_INDIA_CENTER,
        zoom: 5,
        scrollWheelZoom: false,
        zoomControl: false,
      });

      const layerGroup = L.layerGroup().addTo(map);
      mapRef.current = map;
      layerGroupRef.current = layerGroup;

      attachTileLayer('voyager');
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
      tileLayerRef.current = null;
      layerGroupRef.current = null;
      leafletRef.current = null;
      markersMap.clear();
      circlesMap.clear();
      reportsMap.clear();
      setMapReady(false);
    };
  }, [attachTileLayer]);

  // Swap basemap tiles cleanly without resetting zoom/pan
  useEffect(() => {
    if (!mapReady) return;
    attachTileLayer(mapStyle);
  }, [mapStyle, mapReady, attachTileLayer]);

  // Render pins, dashed ~200m privacy circles, and rich thumbnail popups
  useEffect(() => {
    const map = mapRef.current;
    const layerGroup = layerGroupRef.current;
    const L = leafletRef.current;
    if (!mapReady || !map || !layerGroup || !L) return;

    layerGroup.clearLayers();
    markersByIdRef.current.clear();
    circlesByIdRef.current.clear();
    reportsByIdRef.current.clear();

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
      reportsByIdRef.current.set(report.tracking_id, report);

      const privacyCircle = L.circle([lat, lng], {
        radius: 200,
        color: '#0D9488',
        weight: 1.75,
        dashArray: '5 5',
        opacity: 0.72,
        fillColor: '#0D9488',
        fillOpacity: 0.14,
      });
      privacyCircle.bindTooltip(PRIVACY_ZONE_TOOLTIP, {
        direction: 'top',
        sticky: true,
      });
      privacyCircle.addTo(layerGroup);
      circlesByIdRef.current.set(report.tracking_id, privacyCircle);

      const icon = L.divIcon({
        className: 'civiclens-pin-icon',
        html: buildAnimatedPinHtml(colorHex, 30, {
          pulse: report.severity === 'High',
        }),
        iconSize: [30, 38],
        iconAnchor: [15, 36],
        popupAnchor: [0, -34],
      });

      const safeTitle = escapeHtml(report.title);
      const safeCategory = escapeHtml(report.category);
      const safeLocality = escapeHtml(report.locality);
      const safeTrackingId = escapeHtml(report.tracking_id);
      const safeHref = `/issue/${encodeURIComponent(report.tracking_id)}`;
      const safeSeverity = escapeHtml(report.severity);
      const safeImg = sanitizeImageSrcForPopup(report.image_data);

      const thumbHtml = safeImg
        ? `<div style="margin-bottom:8px; overflow:hidden; border-radius:12px; background:#E2E8F0;">
            <img src="${escapeHtml(safeImg)}" alt="${safeTitle}" style="display:block; width:100%; height:108px; object-fit:cover;" />
          </div>`
        : '';

      const popupHtml = `
        <div style="padding:10px; font-family:inherit; color:#0F172A;">
          ${thumbHtml}
          <div style="display:flex; flex-wrap:wrap; align-items:center; gap:4px; margin-bottom:6px;">
            <span style="display:inline-flex; align-items:center; gap:3px; border:1px solid #99F6E4; background:#F0FDFA; color:#0F766E; border-radius:999px; padding:2px 7px; font-size:10px; font-weight:700;">
              &#10003; Human Verified
            </span>
            <span style="border-radius:999px; background:${colorHex}18; color:${colorHex}; padding:2px 7px; font-size:10px; font-weight:700;">
              ${safeSeverity}
            </span>
          </div>
          <div style="font-size:13px; font-weight:700; line-height:1.35; margin-bottom:3px;">${safeTitle}</div>
          <div style="font-size:11px; font-weight:600; color:#1E3A5F; margin-bottom:2px;">${safeCategory}</div>
          <div style="font-size:11px; color:#475569; margin-bottom:4px;">${safeLocality}</div>
          <div style="font-size:10px; color:#0F766E; margin-bottom:8px;">~200m generalized zone &middot; exact pin private</div>
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; border-top:1px solid #E2E8F0; padding-top:8px;">
            <span style="font-family:monospace; font-size:10px; color:#64748B;">${safeTrackingId}</span>
            <a href="${safeHref}" style="display:inline-flex; align-items:center; border-radius:999px; background:#1E3A5F; color:#FFFFFF; font-size:11px; font-weight:600; padding:5px 11px; text-decoration:none;">
              Inspect Report &rarr;
            </a>
          </div>
        </div>
      `;

      const marker = L.marker([lat, lng], { icon, title: report.title });
      marker.bindPopup(popupHtml, { maxWidth: 276, closeButton: true });
      marker.addTo(layerGroup);
      markersByIdRef.current.set(report.tracking_id, marker);
    }

    if (bounds.length === 1 && bounds[0]) {
      map.setView(bounds[0], 15, { animate: false });
    } else if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [48, 48], maxZoom: 14, animate: false });
    }

    const timer = setTimeout(() => map.invalidateSize(), 100);
    return () => clearTimeout(timer);
  }, [approvedReports, mapReady]);

  // Highlight hovered/focused card pin & brighten its ~200m privacy ring without resetting layers
  useEffect(() => {
    const L = leafletRef.current;
    if (!mapReady || !L) return;

    const activeId = hoveredTrackingId ?? null;

    reportsByIdRef.current.forEach((report, trackingId) => {
      const marker = markersByIdRef.current.get(trackingId);
      const circle = circlesByIdRef.current.get(trackingId);
      const colorHex = getSeverityColorHex(report.severity);
      const isActive = trackingId === activeId;

      if (marker) {
        marker.setIcon(
          L.divIcon({
            className: 'civiclens-pin-icon',
            html: buildAnimatedPinHtml(colorHex, isActive ? 34 : 30, {
              pulse: report.severity === 'High' || isActive,
              active: isActive,
            }),
            iconSize: isActive ? [34, 43] : [30, 38],
            iconAnchor: isActive ? [17, 41] : [15, 36],
            popupAnchor: [0, -34],
          })
        );
        marker.setZIndexOffset(isActive ? 1000 : 0);
      }

      if (circle) {
        circle.setStyle({
          color: isActive ? colorHex : '#0D9488',
          weight: isActive ? 2.5 : 1.75,
          opacity: isActive ? 0.95 : 0.72,
          fillColor: isActive ? colorHex : '#0D9488',
          fillOpacity: isActive ? 0.28 : 0.14,
        });
      }
    });
  }, [hoveredTrackingId, mapReady]);

  // Smooth flyTo + open popup when user clicks "Locate on Map" on a card
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || !focusRequest) return;

    const target = reportsByIdRef.current.get(focusRequest.trackingId);
    const marker = markersByIdRef.current.get(focusRequest.trackingId);
    if (!target || !marker) return;

    map.flyTo([target.public_lat, target.public_lng], 15, {
      duration: 0.75,
    });
    const timer = setTimeout(() => {
      marker.openPopup();
    }, 320);
    return () => clearTimeout(timer);
  }, [focusRequest, mapReady]);

  const handleFitAll = () => {
    const map = mapRef.current;
    if (!map) return;
    const pts = approvedReports.map(
      (r): [number, number] => [r.public_lat, r.public_lng]
    );
    if (pts.length === 0) {
      map.flyTo(DEFAULT_INDIA_CENTER, 5, { duration: 0.75 });
    } else if (pts.length === 1 && pts[0]) {
      map.flyTo(pts[0], 15, { duration: 0.75 });
    } else {
      map.flyToBounds(pts, { padding: [48, 48], maxZoom: 14, duration: 0.75 });
    }
  };

  const handleFlyLocal = () => {
    mapRef.current?.flyTo(ASSAM_LOCAL_CENTER, 10, { duration: 0.85 });
  };

  return (
    <div
      className={`relative isolate z-0 flex flex-col overflow-hidden rounded-[24px] border border-slate-300/70 bg-civic-surface shadow-sm ${outerClassName}`}
    >
      <div
        ref={containerRef}
        className={`civic-map-grid w-full ${className}`}
        role="region"
        aria-label="Generalized public map of human-verified civic issues"
      />

      {/* Top-Left Custom Floating Zoom / Fit / Assam Controls */}
      <div className="pointer-events-none absolute left-3 top-3 z-[450]">
        <MapZoomHud
          dark={isDark}
          onZoomIn={() => mapRef.current?.zoomIn()}
          onZoomOut={() => mapRef.current?.zoomOut()}
          onFitAll={handleFitAll}
          onFlyLocal={handleFlyLocal}
        />
      </div>

      {/* Top-Right Map Style Switcher Pill */}
      <div className="pointer-events-none absolute right-3 top-3 z-[450] flex flex-col items-end gap-2">
        <MapStyleSwitcher value={mapStyle} onChange={setMapStyle} />
        {tilesOffline && (
          <div className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-civic-amber-border bg-civic-amber-bg/95 px-2.5 py-1 text-[11px] font-semibold text-civic-amber shadow-sm">
            <WifiOff className="h-3 w-3" aria-hidden="true" />
            <span>Offline grid active</span>
          </div>
        )}
      </div>

      {/* Bottom-Left Frosted Glass Severity & Privacy Legend Pill */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-[450] max-w-[calc(100%-6rem)]">
        <div
          className={`pointer-events-auto flex flex-wrap items-center gap-x-3 gap-y-1 rounded-full border px-3 py-1.5 text-[10px] font-semibold shadow-lg backdrop-blur-md sm:text-[11px] ${
            isDark
              ? 'border-slate-700/80 bg-slate-900/80 text-slate-200'
              : 'border-white/80 bg-white/85 text-slate-700'
          }`}
        >
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-civic-crimson" aria-hidden="true" />
            High
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-civic-amber" aria-hidden="true" />
            Medium
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-civic-teal" aria-hidden="true" />
            Low
          </span>
          <span
            className={`hidden items-center gap-1 border-l pl-2.5 sm:inline-flex ${
              isDark ? 'border-slate-700 text-teal-300' : 'border-slate-300 text-teal-800'
            }`}
          >
            <span
              className="h-2.5 w-2.5 rounded-full border border-dashed border-teal-600 bg-teal-500/20"
              aria-hidden="true"
            />
            ~200m Privacy Zone
          </span>
        </div>
      </div>
    </div>
  );
}
