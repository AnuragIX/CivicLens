'use client';

import 'maplibre-gl/dist/maplibre-gl.css';
import Link from 'next/link';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  ArrowRight,
  Box,
  ChevronRight,
  MapPin,
  RotateCw,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import { useTheme } from '@/components/ThemeProvider';
import {
  buildAnimatedPinHtml,
  DEFAULT_RANGIA_COORDS,
  formatLocationLabel,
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
  variant?: 'desktop' | 'mobile';
}

const HERO_ZONES_SOURCE = 'civiclens-hero-privacy-zones';
const HERO_ZONES_FILL = 'civiclens-hero-privacy-zones-fill';
const HERO_ZONES_LINE = 'civiclens-hero-privacy-zones-line';

export function HeroMapStage3D({
  reports,
  variant = 'desktop',
}: HeroMapStage3DProps) {
  const isMobile = variant === 'mobile';
  const targetPitch = isMobile ? 50 : 55;
  const targetPadding = isMobile
    ? { top: 44, bottom: 28, left: 16, right: 16 }
    : { top: 52, bottom: 96, left: 24, right: 24 };

  const { theme } = useTheme();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import('maplibre-gl').Map | null>(null);
  const markersRef = useRef<import('maplibre-gl').Marker[]>([]);
  const reportsRef = useRef<PublicCivicReport[]>(reports);
  const initialThemeRef = useRef(theme);
  const prevThemeRef = useRef(theme);
  const isFirstStyleRef = useRef(true);
  const pitchRef = useRef(targetPitch);
  const paddingRef = useRef(targetPadding);

  const [mapReady, setMapReady] = useState(false);
  const [mapStyle, setMapStyle] = useState<MapStyleId>(() =>
    theme === 'dark' ? 'dark' : 'street'
  );
  const [tilesOffline, setTilesOffline] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [canParallax, setCanParallax] = useState(false);

  const approvedReports = reports.filter((r) => r.status === 'APPROVED');
  const featured = approvedReports[0] ?? null;

  useEffect(() => {
    reportsRef.current = approvedReports;
  });

  useEffect(() => {
    if (isMobile || typeof window === 'undefined') {
      setCanParallax(false);
      return;
    }
    const desktopMq = window.matchMedia('(min-width: 768px) and (pointer: fine)');
    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setCanParallax(desktopMq.matches && !motionMq.matches);
    sync();
    desktopMq.addEventListener('change', sync);
    motionMq.addEventListener('change', sync);
    return () => {
      desktopMq.removeEventListener('change', sync);
      motionMq.removeEventListener('change', sync);
    };
  }, [isMobile]);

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

    const existing = map.getSource(HERO_ZONES_SOURCE) as
      | import('maplibre-gl').GeoJSONSource
      | undefined;

    if (existing) {
      existing.setData(geojson as unknown as Parameters<typeof existing.setData>[0]);
      return;
    }

    map.addSource(HERO_ZONES_SOURCE, {
      type: 'geojson',
      data: geojson as unknown as import('maplibre-gl').GeoJSONSourceSpecification['data'],
    });

    map.addLayer({
      id: HERO_ZONES_FILL,
      type: 'fill',
      source: HERO_ZONES_SOURCE,
      paint: {
        'fill-color': '#0D9488',
        'fill-opacity': 0.16,
      },
    });

    map.addLayer({
      id: HERO_ZONES_LINE,
      type: 'line',
      source: HERO_ZONES_SOURCE,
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
        zoom: isMobile ? 14.2 : 14.5,
        pitch: pitchRef.current,
        bearing: -20,
        maxZoom: 18,
        scrollZoom: false,
        attributionControl: { compact: true },
      });

      map.setPadding(paddingRef.current);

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
      for (const m of markersRef.current) m.remove();
      markersRef.current = [];
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      isFirstStyleRef.current = true;
      setMapReady(false);
    };
  }, [isMobile, syncZonesLayer]);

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
      for (const report of activeReports) {
        const el = document.createElement('div');
        el.className = 'civiclens-pin-icon';
        el.innerHTML = buildAnimatedPinHtml(
          getSeverityColorHex(report.severity),
          isMobile ? 28 : 30,
          { pulse: report.severity === 'High' }
        );
        el.title = `${report.title} (${report.locality})`;
        el.addEventListener('click', (event) => {
          event.stopPropagation();
          mapRef.current?.flyTo({
            center: [report.public_lng, report.public_lat],
            zoom: isMobile ? 14.8 : 15,
            pitch: pitchRef.current,
            padding: paddingRef.current,
            duration: 650,
          });
        });

        const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' })
          .setLngLat([report.public_lng, report.public_lat])
          .addTo(mapRef.current);
        markersRef.current.push(marker);
      }

      const first = activeReports[0];
      if (first && mapRef.current) {
        mapRef.current.easeTo({
          center: [first.public_lng, first.public_lat],
          zoom: isMobile ? 14.2 : 14.5,
          pitch: pitchRef.current,
          bearing: -20,
          padding: paddingRef.current,
          duration: 600,
        });
      }
    }

    void syncMarkers();

    return () => {
      cancelled = true;
    };
  }, [isMobile, mapReady, reports, syncZonesLayer]);

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!canParallax) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const nx = (event.clientX - rect.left) / rect.width - 0.5;
    const ny = (event.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-ny * 6).toFixed(2)),
      ry: Number((nx * 7).toFixed(2)),
    });
  };

  const handleRotate = () => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({
      bearing: map.getBearing() + 45,
      pitch: pitchRef.current,
      duration: 600,
    });
  };

  // Dedicated unobstructed portrait mobile 3D map stage
  if (isMobile) {
    return (
      <div className="w-full">
        <div className="civic-neu-card p-2">
          <div className="relative isolate z-0 h-[280px] w-full overflow-hidden rounded-[22px]">
            <div
              ref={containerRef}
              className="civic-map-grid h-full w-full"
              role="application"
              aria-label="Interactive portrait 3D preview map showing generalized ~200m public zones"
            />

            {/* Single compact top-right control pill */}
            <div className="pointer-events-none absolute right-2.5 top-2.5 z-10 flex items-center gap-1.5">
              <div
                role="group"
                aria-label="Hero map style"
                className="pointer-events-auto inline-flex items-center rounded-full border border-slate-200/90 bg-white/95 p-0.5 shadow-md dark:border-slate-700/80 dark:bg-slate-900/95"
              >
                {MAP_STYLE_OPTIONS.map((opt) => {
                  const active = mapStyle === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setMapStyle(opt.id)}
                      aria-pressed={active}
                      className={`min-h-[30px] rounded-full px-2.5 text-[11px] font-semibold transition-colors ${
                        active
                          ? 'bg-[#1E3A5F] text-white dark:bg-teal-600'
                          : 'text-slate-700 dark:text-slate-300'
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
                title="Rotate 3D view"
                aria-label="Rotate 3D map view by 45 degrees"
                className="pointer-events-auto inline-flex h-[34px] w-[34px] items-center justify-center rounded-full border border-slate-200/90 bg-white/95 text-slate-800 shadow-md dark:border-slate-700/80 dark:bg-slate-900/95 dark:text-slate-100"
              >
                <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            {tilesOffline && (
              <div className="pointer-events-none absolute left-2.5 top-2.5 z-10 inline-flex items-center gap-1 rounded-full border border-civic-amber-border bg-civic-amber-bg/95 px-2.5 py-1 text-[10px] font-semibold text-amber-800 dark:border-amber-500/40 dark:bg-amber-950/90 dark:text-amber-300">
                <WifiOff className="h-3 w-3" aria-hidden="true" />
                <span>Offline</span>
              </div>
            )}
          </div>
        </div>

        {/* Floating featured verified issue card tucked cleanly beneath the portrait map */}
        {featured && (
          <Link
            href={`/issue/${encodeURIComponent(featured.tracking_id)}`}
            className="civic-neu-card-sm relative z-10 mx-2 -mt-4 flex items-center justify-between gap-3 border border-white/60 p-3.5 transition-transform active:scale-[0.99] dark:border-slate-700/70"
          >
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
                <span className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-300">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: getSeverityColorHex(featured.severity) }}
                    aria-hidden="true"
                  />
                  <span>{featured.severity}</span>
                </span>
                <span className="rounded-full bg-teal-600/15 px-2 py-0.5 text-teal-800 dark:bg-teal-400/15 dark:text-teal-300">
                  ~200m Zone
                </span>
              </div>
              <p className="line-clamp-1 text-xs font-bold text-slate-900 dark:text-slate-100">
                {featured.title}
              </p>
              <p className="flex items-center gap-1 truncate text-[11px] text-slate-600 dark:text-slate-400">
                <MapPin className="h-3 w-3 shrink-0 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                <span className="truncate">
                  {formatLocationLabel(featured.locality, featured.city, featured.state)}
                </span>
              </p>
            </div>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-600 text-white">
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </Link>
        )}
      </div>
    );
  }

  // Desktop 3D tilted hero stage with clean non-overlapping inset overlays
  return (
    <div
      className="civic-3d-scene relative w-full"
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setTilt({ rx: 0, ry: 0 })}
    >
      <div
        className="civic-3d-stage civic-neu-card relative h-[400px] p-2.5 sm:h-[440px] sm:p-3 lg:h-[480px]"
        style={
          canParallax
            ? { transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)` }
            : undefined
        }
      >
        {/* Clipped vector map viewport */}
        <div className="relative isolate z-0 h-full w-full overflow-hidden rounded-[22px]">
          <div
            ref={containerRef}
            className="civic-map-grid h-full w-full"
            role="application"
            aria-label="Interactive tilted 3D preview map showing public generalized ~200m zones"
          />

          {/* Top-left solid emerald trust chip cleanly inset */}
          <div className="civic-3d-float-sm pointer-events-none absolute left-3.5 top-3.5 z-10">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/70 bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white shadow-md">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>EXIF Stripped · Zero Accounts</span>
            </span>
          </div>

          {/* Top-right compact style + 3D orbit controls cleanly inset */}
          <div className="pointer-events-none absolute right-3.5 top-3.5 z-10 flex items-center gap-1.5">
            <div
              role="group"
              aria-label="Hero map style"
              className="pointer-events-auto inline-flex items-center rounded-full border border-slate-200/90 bg-white/95 p-0.5 shadow-md dark:border-slate-700/80 dark:bg-slate-900/95"
            >
              {MAP_STYLE_OPTIONS.map((opt) => {
                const active = mapStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMapStyle(opt.id)}
                    aria-pressed={active}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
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
              className="pointer-events-auto inline-flex h-8 items-center gap-1 rounded-full border border-slate-200/90 bg-white/95 px-2.5 text-[11px] font-semibold text-slate-800 shadow-md transition-colors hover:bg-teal-600 hover:text-white dark:border-slate-700/80 dark:bg-slate-900/95 dark:text-slate-100 dark:hover:bg-teal-600"
            >
              <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden xl:inline">Rotate</span>
            </button>
          </div>

          {tilesOffline && (
            <div className="pointer-events-none absolute right-3.5 top-14 z-10 inline-flex items-center gap-1.5 rounded-full border border-civic-amber-border bg-civic-amber-bg/95 px-2.5 py-1 text-[10px] font-semibold text-amber-800 dark:border-amber-500/40 dark:bg-amber-950/90 dark:text-amber-300">
              <WifiOff className="h-3 w-3" aria-hidden="true" />
              <span>Offline grid active</span>
            </div>
          )}

          {/* Bottom-left featured verified report cleanly inset */}
          {featured && (
            <Link
              href={`/issue/${encodeURIComponent(featured.tracking_id)}`}
              className="pointer-events-auto absolute bottom-3.5 left-3.5 z-10 block w-[240px] max-w-[calc(100%-12rem)] rounded-[18px] border border-slate-200/90 bg-white/95 p-3 shadow-lg transition-transform hover:-translate-y-0.5 dark:border-slate-700/80 dark:bg-slate-900/95 xl:w-[270px]"
            >
              <div className="flex items-center justify-between gap-2 text-[10px] font-semibold">
                <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: getSeverityColorHex(featured.severity) }}
                    aria-hidden="true"
                  />
                  <span>{featured.severity} Priority</span>
                </span>
                <span className="rounded-full bg-teal-600/15 px-2 py-0.5 text-teal-800 dark:bg-teal-400/15 dark:text-teal-300">
                  ~200m Zone
                </span>
              </div>
              <p className="mt-1 line-clamp-1 text-xs font-bold text-slate-900 dark:text-slate-100">
                {featured.title}
              </p>
              <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-slate-600 dark:text-slate-400">
                <MapPin className="h-3 w-3 shrink-0 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                <span className="truncate">
                  {formatLocationLabel(featured.locality, featured.city, featured.state)}
                </span>
              </p>
            </Link>
          )}

          {/* Bottom-right pill cleanly offset left of MapLibre compact (i) button */}
          <Link
            href="/explore"
            className="pointer-events-auto absolute bottom-3.5 right-12 z-10 inline-flex items-center gap-1.5 rounded-full bg-teal-600 px-3 py-1.5 text-[11px] font-semibold text-white shadow-lg transition-colors hover:bg-teal-700"
          >
            <Box className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden xl:inline">3D Live Preview ·</span>
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              Open Full Map
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </span>
          </Link>
        </div>
      </div>
    </div>
  );
}
