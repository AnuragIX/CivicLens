'use client';

import 'maplibre-gl/dist/maplibre-gl.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { MapStyleSwitcher, MapZoomHud } from '@/components/MapHud';
import { useTheme } from '@/components/ThemeProvider';
import {
  buildAnimatedPinHtml,
  escapeHtml,
  getSeverityColorHex,
} from '@/lib/format';
import { loadMapLibre } from '@/lib/loadMapLibre';
import {
  createCirclePolygonGeoJson,
  getMapStyleInput,
  OPENFREEMAP_FIORD_FALLBACK_STYLE,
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

// MapLibre strictly uses [lng, lat] order
const DEFAULT_INDIA_CENTER: [number, number] = [82.8, 23.6];
const ASSAM_LOCAL_CENTER: [number, number] = [91.68, 26.32];
const PRIVACY_SOURCE_ID = 'civiclens-privacy-zones';
const PRIVACY_FILL_LAYER_ID = 'civiclens-privacy-zones-fill';
const PRIVACY_LINE_LAYER_ID = 'civiclens-privacy-zones-line';

export function CivicMap({
  reports,
  hoveredTrackingId = null,
  focusRequest = null,
  className = 'h-[440px]',
  outerClassName = '',
}: CivicMapProps) {
  const { theme } = useTheme();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import('maplibre-gl').Map | null>(null);
  const mlRef = useRef<typeof import('maplibre-gl') | null>(null);
  const markersRef = useRef<
    Map<
      string,
      {
        marker: import('maplibre-gl').Marker;
        popup: import('maplibre-gl').Popup;
        el: HTMLDivElement;
        report: PublicCivicReport;
      }
    >
  >(new Map());
  const hoveredIdRef = useRef<string | null>(hoveredTrackingId);
  const approvedRef = useRef<PublicCivicReport[]>([]);
  const initialThemeRef = useRef(theme);
  const prevThemeRef = useRef(theme);
  const hasFittedRef = useRef(false);
  const triedDarkFallbackRef = useRef(false);
  const isFirstStyleRef = useRef(true);

  const [mapReady, setMapReady] = useState(false);
  const [mapStyle, setMapStyle] = useState<MapStyleId>(() =>
    theme === 'dark' ? 'dark' : 'street'
  );
  const mapStyleRef = useRef<MapStyleId>(mapStyle);
  useEffect(() => {
    mapStyleRef.current = mapStyle;
  }, [mapStyle]);
  const [is3D, setIs3D] = useState(false);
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

  useEffect(() => {
    hoveredIdRef.current = hoveredTrackingId;
  }, [hoveredTrackingId]);

  useEffect(() => {
    approvedRef.current = approvedReports;
  }, [approvedReports]);

  const buildPrivacyGeoJson = useCallback(
    (list: PublicCivicReport[], activeId: string | null) => ({
      type: 'FeatureCollection' as const,
      features: list.map((report) => {
        const isActive = report.tracking_id === activeId;
        const colorHex = getSeverityColorHex(report.severity);
        return createCirclePolygonGeoJson(
          report.public_lng,
          report.public_lat,
          200,
          48,
          {
            tracking_id: report.tracking_id,
            fill_color: isActive ? colorHex : '#0D9488',
            fill_opacity: isActive ? 0.3 : 0.16,
            line_color: isActive ? colorHex : '#0D9488',
            line_width: isActive ? 2.5 : 1.75,
          }
        );
      }),
    }),
    []
  );

  const syncPrivacyLayers = useCallback((force = false) => {
    const map = mapRef.current;
    if (!map || (!force && !map.isStyleLoaded())) return;

    const data = buildPrivacyGeoJson(approvedRef.current, hoveredIdRef.current);
    const existing = map.getSource(PRIVACY_SOURCE_ID) as
      | import('maplibre-gl').GeoJSONSource
      | undefined;

    if (existing) {
      existing.setData(data as unknown as Parameters<typeof existing.setData>[0]);
      return;
    }

    map.addSource(PRIVACY_SOURCE_ID, {
      type: 'geojson',
      data: data as unknown as import('maplibre-gl').GeoJSONSourceSpecification['data'],
    });

    map.addLayer({
      id: PRIVACY_FILL_LAYER_ID,
      type: 'fill',
      source: PRIVACY_SOURCE_ID,
      paint: {
        'fill-color': ['get', 'fill_color'],
        'fill-opacity': ['get', 'fill_opacity'],
      },
    });

    map.addLayer({
      id: PRIVACY_LINE_LAYER_ID,
      type: 'line',
      source: PRIVACY_SOURCE_ID,
      paint: {
        'line-color': ['get', 'line_color'],
        'line-width': ['get', 'line_width'],
        'line-dasharray': [4, 3],
        'line-opacity': 0.9,
      },
    });
  }, [buildPrivacyGeoJson]);

  // Initialize MapLibre dynamically on client mount only
  useEffect(() => {
    let cancelled = false;
    let resizeTimer: ReturnType<typeof setTimeout> | undefined;
    const markersMap = markersRef.current;

    async function initMap() {
      const container = containerRef.current;
      if (!container) return;

      const maplibregl = await loadMapLibre();
      if (cancelled || !containerRef.current) return;
      if (mapRef.current) return;

      mlRef.current = maplibregl;
      const startStyle: MapStyleId =
        initialThemeRef.current === 'dark' ? 'dark' : 'street';
      let errorCount = 0;

      const map = new maplibregl.Map({
        container: containerRef.current,
        style: getMapStyleInput(startStyle),
        center: DEFAULT_INDIA_CENTER,
        zoom: 4.3,
        maxZoom: 18,
        scrollZoom: false,
        attributionControl: { compact: true },
      });

      map.on('style.load', () => {
        if (cancelled) return;
        errorCount = 0;
        setTilesOffline(false);
        syncPrivacyLayers(true);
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
        // One-time fallback to OpenFreeMap Fiord if Dark vector style fails to load
        if (
          !triedDarkFallbackRef.current &&
          mapStyleRef.current === 'dark' &&
          errorCount >= 3
        ) {
          triedDarkFallbackRef.current = true;
          try {
            map.setStyle(OPENFREEMAP_FIORD_FALLBACK_STYLE);
            return;
          } catch {
            // Fall through to offline indicator
          }
        }
        if (errorCount >= 4) {
          setTilesOffline(true);
        }
      });

      mapRef.current = map;
      setMapReady(true);

      resizeTimer = setTimeout(() => {
        map.resize();
      }, 160);
    }

    void initMap();

    return () => {
      cancelled = true;
      if (resizeTimer !== undefined) clearTimeout(resizeTimer);
      markersMap.forEach((item) => item.marker.remove());
      markersMap.clear();
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      mlRef.current = null;
      hasFittedRef.current = false;
      isFirstStyleRef.current = true;
      setMapReady(false);
    };
  }, [syncPrivacyLayers]);

  // Auto-sync map style ONLY when the user toggles the site Light / Dark theme
  useEffect(() => {
    if (prevThemeRef.current === theme) return;
    prevThemeRef.current = theme;
    setMapStyle(theme === 'dark' ? 'dark' : 'street');
  }, [theme]);

  // Swap vector/satellite styles cleanly (privacy layers re-attach inside 'style.load')
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;

    if (isFirstStyleRef.current) {
      isFirstStyleRef.current = false;
      return;
    }

    triedDarkFallbackRef.current = false;
    map.setStyle(getMapStyleInput(mapStyle));
  }, [mapStyle, mapReady]);

  // Render animated DOM markers, rich popups, and GeoJSON ~200m privacy rings
  useEffect(() => {
    const map = mapRef.current;
    const maplibregl = mlRef.current;
    if (!mapReady || !map || !maplibregl) return;

    markersRef.current.forEach((entry) => entry.marker.remove());
    markersRef.current.clear();

    if (approvedReports.length === 0) {
      syncPrivacyLayers();
      map.flyTo({ center: DEFAULT_INDIA_CENTER, zoom: 4.3, duration: 500 });
      return;
    }

    const bounds = new maplibregl.LngLatBounds();

    for (const report of approvedReports) {
      const lng = report.public_lng;
      const lat = report.public_lat;
      const colorHex = getSeverityColorHex(report.severity);
      bounds.extend([lng, lat]);

      const safeTitle = escapeHtml(report.title);
      const safeCategory = escapeHtml(report.category);
      const safeLocality = escapeHtml(report.locality);
      const safeTrackingId = escapeHtml(report.tracking_id);
      const validTrackingRoute = /^CL-[A-Z0-9-]+$/.test(report.tracking_id)
        ? `/issue/${encodeURIComponent(report.tracking_id)}`
        : '/';
      const safeHref = escapeHtml(validTrackingRoute);
      const safeSeverity = escapeHtml(report.severity);
      const safeImg = sanitizeImageSrcForPopup(report.image_data);

      const thumbHtml = safeImg
        ? `<div style="margin-bottom:8px; overflow:hidden; border-radius:12px; background:#334155;">
            <img src="${escapeHtml(safeImg)}" alt="${safeTitle}" style="display:block; width:100%; height:108px; object-fit:cover;" />
          </div>`
        : '';

      const popupHtml = `
        <div class="civic-popup-body">
          ${thumbHtml}
          <div style="display:flex; flex-wrap:wrap; align-items:center; gap:4px; margin-bottom:6px;">
            <span style="display:inline-flex; align-items:center; gap:3px; border:1px solid #99F6E4; background:#F0FDFA; color:#0F766E; border-radius:999px; padding:2px 7px; font-size:10px; font-weight:700;">
              &#10003; Human Verified
            </span>
            <span style="border-radius:999px; background:${colorHex}20; color:${colorHex}; padding:2px 7px; font-size:10px; font-weight:700;">
              ${safeSeverity}
            </span>
          </div>
          <div style="font-size:13px; font-weight:700; line-height:1.35; margin-bottom:3px;">${safeTitle}</div>
          <div style="font-size:11px; font-weight:600; color:#0D9488; margin-bottom:2px;">${safeCategory}</div>
          <div class="civic-popup-meta" style="font-size:11px; margin-bottom:4px;">${safeLocality}</div>
          <div style="font-size:10px; color:#0D9488; margin-bottom:8px;">~200m generalized zone &middot; exact pin private</div>
          <div class="civic-popup-divider" style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding-top:8px;">
            <span class="civic-popup-meta" style="font-family:monospace; font-size:10px;">${safeTrackingId}</span>
            <a href="${safeHref}" style="display:inline-flex; align-items:center; border-radius:999px; background:#0F766E; color:#FFFFFF; font-size:11px; font-weight:600; padding:5px 11px; text-decoration:none;">
              Inspect Report &rarr;
            </a>
          </div>
        </div>
      `;

      const popup = new maplibregl.Popup({
        offset: 36,
        maxWidth: '280px',
        closeButton: true,
      }).setHTML(popupHtml);

      const el = document.createElement('div');
      el.className = 'civiclens-pin-icon';
      el.setAttribute('aria-label', report.title);
      el.innerHTML = buildAnimatedPinHtml(colorHex, 30, {
        pulse:
          report.severity === 'High' ||
          report.tracking_id === hoveredIdRef.current,
        active: report.tracking_id === hoveredIdRef.current,
      });

      const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' })
        .setLngLat([lng, lat])
        .setPopup(popup)
        .addTo(map);

      markersRef.current.set(report.tracking_id, {
        marker,
        popup,
        el,
        report,
      });
    }

    syncPrivacyLayers();

    if (!hasFittedRef.current || approvedReports.length === 1) {
      hasFittedRef.current = true;
      if (approvedReports.length === 1 && approvedReports[0]) {
        map.jumpTo({
          center: [approvedReports[0].public_lng, approvedReports[0].public_lat],
          zoom: 14.5,
        });
      } else {
        map.fitBounds(bounds, { padding: 52, maxZoom: 13.5, duration: 0 });
      }
    }
  }, [approvedReports, mapReady, syncPrivacyLayers]);

  // Highlight hovered/focused card pin & brighten its ~200m privacy ring without recreating markers
  useEffect(() => {
    if (!mapReady) return;
    markersRef.current.forEach(({ el, report }, trackingId) => {
      const colorHex = getSeverityColorHex(report.severity);
      const isActive = trackingId === hoveredTrackingId;
      el.innerHTML = buildAnimatedPinHtml(colorHex, isActive ? 34 : 30, {
        pulse: report.severity === 'High' || isActive,
        active: isActive,
      });
      el.style.zIndex = isActive ? '10' : '1';
    });
    syncPrivacyLayers();
  }, [hoveredTrackingId, mapReady, syncPrivacyLayers]);

  // Smooth flyTo + open popup when user clicks "Locate" on an IssueCard
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || !focusRequest) return;

    const entry = markersRef.current.get(focusRequest.trackingId);
    if (!entry) return;

    markersRef.current.forEach((other) => {
      if (other !== entry && other.popup.isOpen()) {
        other.popup.remove();
      }
    });

    map.flyTo({
      center: [entry.report.public_lng, entry.report.public_lat],
      zoom: 15,
      pitch: is3D ? 50 : 0,
      duration: 750,
    });

    const timer = setTimeout(() => {
      if (!entry.popup.isOpen()) {
        entry.marker.togglePopup();
      }
    }, 340);

    return () => clearTimeout(timer);
  }, [focusRequest, mapReady, is3D]);

  const handleToggle3D = () => {
    const map = mapRef.current;
    const next = !is3D;
    setIs3D(next);
    map?.easeTo({
      pitch: next ? 50 : 0,
      bearing: next ? -15 : 0,
      duration: 600,
    });
  };

  const handleFitAll = () => {
    const map = mapRef.current;
    const maplibregl = mlRef.current;
    if (!map || !maplibregl) return;

    if (approvedReports.length === 0) {
      map.flyTo({ center: DEFAULT_INDIA_CENTER, zoom: 4.3, pitch: 0, bearing: 0, duration: 750 });
      setIs3D(false);
      return;
    }

    if (approvedReports.length === 1 && approvedReports[0]) {
      map.flyTo({
        center: [approvedReports[0].public_lng, approvedReports[0].public_lat],
        zoom: 14.5,
        pitch: is3D ? 50 : 0,
        duration: 750,
      });
      return;
    }

    const bounds = new maplibregl.LngLatBounds();
    for (const r of approvedReports) {
      bounds.extend([r.public_lng, r.public_lat]);
    }
    map.fitBounds(bounds, { padding: 52, maxZoom: 13.5, duration: 750 });
  };

  const handleFlyLocal = () => {
    mapRef.current?.flyTo({
      center: ASSAM_LOCAL_CENTER,
      zoom: 10,
      pitch: is3D ? 50 : 0,
      duration: 850,
    });
  };

  return (
    <div
      className={`relative isolate z-0 flex flex-col overflow-hidden rounded-[24px] border border-slate-300/70 bg-civic-surface shadow-sm dark:border-slate-700/70 dark:bg-slate-900 ${outerClassName}`}
    >
      <div
        ref={containerRef}
        className={`civic-map-grid w-full ${className}`}
        role="region"
        aria-label="Generalized vector map of human-verified civic issues"
      />

      {/* Top-Right Compact Map Style Switcher + 3D Tilt Toggle */}
      <div className="pointer-events-none absolute right-3 top-3 z-10 flex flex-col items-end gap-2">
        <MapStyleSwitcher
          value={mapStyle}
          onChange={setMapStyle}
          show3DToggle
          is3D={is3D}
          onToggle3D={handleToggle3D}
        />
        {tilesOffline && (
          <div className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-civic-amber-border bg-civic-amber-bg/95 px-2.5 py-1 text-[11px] font-semibold text-civic-amber shadow-sm dark:border-amber-500/40 dark:bg-amber-950/90 dark:text-amber-300">
            <WifiOff className="h-3 w-3" aria-hidden="true" />
            <span>Offline grid active</span>
          </div>
        )}
      </div>

      {/* Bottom-Right Unified Vertical Control Dock */}
      <div className="pointer-events-none absolute bottom-9 right-3 z-10">
        <MapZoomHud
          onZoomIn={() => mapRef.current?.zoomIn()}
          onZoomOut={() => mapRef.current?.zoomOut()}
          onFitAll={handleFitAll}
          onFlyLocal={handleFlyLocal}
        />
      </div>

      {/* Bottom-Left Minimal Single-Row Legend Pill */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-10 hidden sm:inline-flex">
        <div className="inline-flex items-center gap-3 rounded-full border border-slate-200/80 bg-white/90 px-3 py-1.5 text-[11px] font-medium text-slate-700 shadow-md backdrop-blur-md dark:border-slate-700/80 dark:bg-slate-900/90 dark:text-slate-200">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-civic-crimson" aria-hidden="true" />
            High
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-civic-amber" aria-hidden="true" />
            Med
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-civic-teal" aria-hidden="true" />
            Low
          </span>
          <span className="inline-flex items-center gap-1.5 border-l border-slate-300/80 pl-2.5 text-teal-800 dark:border-slate-700 dark:text-teal-300">
            <span
              className="h-2.5 w-2.5 rounded-full border border-dashed border-teal-600 bg-teal-500/20"
              aria-hidden="true"
            />
            ~200m Zone
          </span>
        </div>
      </div>
    </div>
  );
}
