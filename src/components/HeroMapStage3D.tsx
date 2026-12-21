'use client';

import 'maplibre-gl/dist/maplibre-gl.css';
import Link from 'next/link';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  ArrowRight,
  ChevronRight,
  MapPin,
  Navigation,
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
  const defaultPitch = isMobile ? 52 : 60;
  const targetPadding = useMemo(
    () =>
      isMobile
        ? { top: 44, bottom: 28, left: 16, right: 16 }
        : { top: 56, bottom: 108, left: 24, right: 24 },
    [isMobile]
  );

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
  const pitchRef = useRef(defaultPitch);
  const paddingRef = useRef(targetPadding);
  const orbitRafRef = useRef<number | null>(null);

  const [mapReady, setMapReady] = useState(false);
  const [mapStyle, setMapStyle] = useState<MapStyleId>(() =>
    theme === 'dark' ? 'dark' : 'street'
  );
  const [is3D, setIs3D] = useState(true);
  const [isOrbiting, setIsOrbiting] = useState(false);
  const [featuredIndex, setFeaturedIndex] = useState(0);
  const [tilesOffline, setTilesOffline] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [canParallax, setCanParallax] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  const safeIndex =
    approvedReports.length > 0 ? featuredIndex % approvedReports.length : 0;
  const featured = approvedReports[safeIndex] ?? null;

  useEffect(() => {
    reportsRef.current = approvedReports;
  }, [approvedReports]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const desktopMq = window.matchMedia('(min-width: 768px) and (pointer: fine)');
    const sync = () => {
      setPrefersReducedMotion(motionMq.matches);
      setCanParallax(!isMobile && desktopMq.matches && !motionMq.matches);
      if (motionMq.matches) setIsOrbiting(false);
    };
    sync();
    motionMq.addEventListener('change', sync);
    desktopMq.addEventListener('change', sync);
    return () => {
      motionMq.removeEventListener('change', sync);
      desktopMq.removeEventListener('change', sync);
    };
  }, [isMobile]);

  const stopOrbit = useCallback(() => {
    setIsOrbiting(false);
    if (orbitRafRef.current !== null) {
      cancelAnimationFrame(orbitRafRef.current);
      orbitRafRef.current = null;
    }
  }, []);

  // Continuous gentle 3D bearing orbit (desktop only, stops on drag or reduced motion)
  useEffect(() => {
    if (!isOrbiting || !mapReady || prefersReducedMotion || isMobile) {
      if (orbitRafRef.current !== null) {
        cancelAnimationFrame(orbitRafRef.current);
        orbitRafRef.current = null;
      }
      return;
    }

    const tick = () => {
      const map = mapRef.current;
      if (!map) return;
      map.setBearing((map.getBearing() + 0.18) % 360);
      orbitRafRef.current = requestAnimationFrame(tick);
    };
    orbitRafRef.current = requestAnimationFrame(tick);

    return () => {
      if (orbitRafRef.current !== null) {
        cancelAnimationFrame(orbitRafRef.current);
        orbitRafRef.current = null;
      }
    };
  }, [isOrbiting, mapReady, prefersReducedMotion, isMobile]);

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
        zoom: isMobile ? 14.2 : 14.6,
        pitch: pitchRef.current,
        bearing: -20,
        maxZoom: 18,
        scrollZoom: false,
        attributionControl: { compact: true },
      });

      map.setPadding(paddingRef.current);

      // Pause orbit immediately if user interacts directly with the map
      map.on('dragstart', () => {
        if (!cancelled) stopOrbit();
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
      if (orbitRafRef.current !== null) {
        cancelAnimationFrame(orbitRafRef.current);
        orbitRafRef.current = null;
      }
      for (const m of markersRef.current) m.remove();
      markersRef.current = [];
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      isFirstStyleRef.current = true;
      setMapReady(false);
    };
  }, [isMobile, stopOrbit, syncZonesLayer]);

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
      activeReports.forEach((report, idx) => {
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
          stopOrbit();
          setFeaturedIndex(idx);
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
          .addTo(mapRef.current!);
        markersRef.current.push(marker);
      });

      const target = activeReports[0];
      if (target && mapRef.current) {
        mapRef.current.easeTo({
          center: [target.public_lng, target.public_lat],
          zoom: isMobile ? 14.2 : 14.6,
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
  }, [approvedReports, isMobile, mapReady, stopOrbit, syncZonesLayer]);

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!canParallax) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const nx = (event.clientX - rect.left) / rect.width - 0.5;
    const ny = (event.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-ny * 4).toFixed(2)),
      ry: Number((nx * 4).toFixed(2)),
    });
  };

  const handleTogglePitch = () => {
    const map = mapRef.current;
    if (!map) return;
    const nextIs3D = !is3D;
    const nextPitch = nextIs3D ? 60 : 0;
    pitchRef.current = nextPitch;
    setIs3D(nextIs3D);
    map.easeTo({ pitch: nextPitch, duration: 550 });
  };

  const handleNextIssue = () => {
    const list = reportsRef.current;
    if (list.length < 2) return;
    stopOrbit();
    const nextIdx = (safeIndex + 1) % list.length;
    const nextReport = list[nextIdx];
    if (!nextReport) return;
    setFeaturedIndex(nextIdx);
    mapRef.current?.flyTo({
      center: [nextReport.public_lng, nextReport.public_lat],
      zoom: 15,
      pitch: pitchRef.current,
      padding: paddingRef.current,
      duration: 750,
    });
  };

  const handleMobileRotate = () => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({
      bearing: map.getBearing() + 45,
      pitch: pitchRef.current,
      duration: 600,
    });
  };

  // Dedicated seamless single-frame mobile 3D map card (zero double boxes, unobstructed attribution)
  if (isMobile) {
    return (
      <div className="overflow-hidden rounded-[24px] border border-slate-200/90 bg-white shadow-[0_8px_24px_rgba(15,23,42,0.06)] dark:border-slate-800 dark:bg-[#1b2232] dark:shadow-[0_8px_24px_rgba(0,0,0,0.35)]">
        <div className="relative isolate z-0 h-[255px] w-full overflow-hidden">
          <div
            ref={containerRef}
            className="civic-map-grid h-full w-full"
            role="application"
            aria-label="Interactive portrait 3D preview map showing generalized ~200m public zones"
          />

          {/* Single compact top-right control pill */}
          <div className="pointer-events-none absolute right-3 top-3 z-10 flex items-center gap-1.5">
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
              onClick={handleMobileRotate}
              title="Rotate 3D view"
              aria-label="Rotate 3D map view by 45 degrees"
              className="pointer-events-auto inline-flex h-[34px] w-[34px] items-center justify-center rounded-full border border-slate-200/90 bg-white/95 text-slate-800 shadow-md dark:border-slate-700/80 dark:bg-slate-900/95 dark:text-slate-100"
            >
              <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {tilesOffline && (
            <div className="pointer-events-none absolute left-3 top-3 z-10 inline-flex items-center gap-1 rounded-full border border-civic-amber-border bg-civic-amber-bg/95 px-2.5 py-1 text-[10px] font-semibold text-amber-800 dark:border-amber-500/40 dark:bg-amber-950/90 dark:text-amber-300">
              <WifiOff className="h-3 w-3" aria-hidden="true" />
              <span>Offline</span>
            </div>
          )}
        </div>

        {/* Flush docked featured report footer */}
        {featured && (
          <Link
            href={`/issue/${encodeURIComponent(featured.tracking_id)}`}
            className="flex items-center justify-between gap-3 border-t border-slate-200/80 px-4 py-3.5 transition-colors active:bg-slate-50 dark:border-slate-800 dark:active:bg-slate-800/60"
          >
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: getSeverityColorHex(featured.severity) }}
                    aria-hidden="true"
                  />
                  <span>{featured.severity}</span>
                </span>
                <span className="text-slate-400" aria-hidden="true">·</span>
                <span className="text-teal-700 dark:text-teal-400">
                  ~200m Public Zone
                </span>
              </div>
              <p className="line-clamp-1 text-sm font-bold text-slate-900 dark:text-white">
                {featured.title}
              </p>
              <p className="flex items-center gap-1 truncate text-xs text-slate-600 dark:text-slate-400">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                <span className="truncate">
                  {formatLocationLabel(featured.locality, featured.city, featured.state)}
                </span>
              </p>
            </div>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-600 text-white shadow-sm">
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </Link>
        )}
      </div>
    );
  }

  // Desktop sculpted 3D plinth map stage — attribution unobstructed!
  return (
    <div
      className="civic-3d-scene relative w-full pb-3"
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setTilt({ rx: 0, ry: 0 })}
    >
      <div
        className="civic-3d-stage civic-neu-card civic-3d-plinth relative h-[410px] p-2.5 sm:h-[450px] sm:p-3 lg:h-[480px]"
        style={
          canParallax
            ? { transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)` }
            : undefined
        }
      >
        <div className="relative isolate z-0 h-full w-full overflow-hidden rounded-[22px]">
          <div
            ref={containerRef}
            className="civic-map-grid h-full w-full"
            role="application"
            aria-label="Interactive orbiting 3D preview map showing public generalized ~200m zones"
          />

          {/* Top-left Z-elevated solid emerald trust badge */}
          <div className="civic-3d-float-sm pointer-events-none absolute left-3.5 top-3.5 z-10">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/70 bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white shadow-md">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>EXIF Stripped · Zero Accounts</span>
            </span>
          </div>

          {/* Top-right unified control pill: Map | Sat | Dark + Orbit + 2D/3D + Next */}
          <div className="pointer-events-auto absolute right-3.5 top-3.5 z-10 flex items-center gap-1 rounded-full border border-slate-200/90 bg-white/95 p-1 shadow-md dark:border-slate-700/80 dark:bg-slate-900/95">
            <div role="group" aria-label="Hero map style" className="inline-flex items-center">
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

            <span className="mx-0.5 h-4 w-px bg-slate-300/80 dark:bg-slate-700" aria-hidden="true" />

            <button
              type="button"
              onClick={() => {
                if (prefersReducedMotion) return;
                setIsOrbiting((prev) => !prev);
              }}
              disabled={prefersReducedMotion}
              aria-pressed={isOrbiting}
              title={
                prefersReducedMotion
                  ? 'Orbit paused (Reduced Motion active)'
                  : isOrbiting
                    ? 'Stop 3D orbit'
                    : 'Start continuous 3D orbit'
              }
              className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold transition-colors ${
                isOrbiting
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-700 hover:bg-slate-200/70 dark:text-slate-200 dark:hover:bg-slate-800'
              } disabled:cursor-not-allowed disabled:opacity-45`}
            >
              <RotateCw
                className={`h-3 w-3 ${isOrbiting ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span className="hidden xl:inline">Orbit</span>
            </button>

            <button
              type="button"
              onClick={handleTogglePitch}
              aria-pressed={is3D}
              title={is3D ? 'Switch to 2D top-down' : 'Switch to 3D tilted view'}
              className={`rounded-full px-2 py-1 text-[11px] font-bold transition-colors ${
                is3D
                  ? 'bg-teal-600/15 text-teal-800 dark:bg-teal-400/20 dark:text-teal-300'
                  : 'text-slate-700 hover:bg-slate-200/70 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              {is3D ? '3D' : '2D'}
            </button>

            {approvedReports.length > 1 && (
              <button
                type="button"
                onClick={handleNextIssue}
                title="Fly to next verified issue"
                className="inline-flex items-center gap-0.5 rounded-full bg-[#1E3A5F] px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-slate-900 dark:bg-blue-600 dark:hover:bg-blue-700"
              >
                <Navigation className="h-3 w-3" aria-hidden="true" />
                <span className="hidden xl:inline">Next</span>
              </button>
            )}
          </div>

          {tilesOffline && (
            <div className="pointer-events-none absolute right-3.5 top-14 z-10 inline-flex items-center gap-1.5 rounded-full border border-civic-amber-border bg-civic-amber-bg/95 px-2.5 py-1 text-[10px] font-semibold text-amber-800 dark:border-amber-500/40 dark:bg-amber-950/90 dark:text-amber-300">
              <WifiOff className="h-3 w-3" aria-hidden="true" />
              <span>Offline grid active</span>
            </div>
          )}

          {/* Bottom-left live verified report card with inline Open Full Map -> link (leaves bottom-right attribution 100% clear) */}
          {featured && (
            <div className="pointer-events-auto absolute bottom-3.5 left-3.5 z-10 w-[280px] max-w-[calc(100%-3.75rem)] rounded-[18px] border border-slate-200/90 bg-white/95 p-3 shadow-lg dark:border-slate-700/80 dark:bg-slate-900/95">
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
                  ~200m Public Zone
                </span>
              </div>

              <Link
                href={`/issue/${encodeURIComponent(featured.tracking_id)}`}
                className="mt-1.5 block line-clamp-1 text-xs font-bold text-slate-900 hover:text-teal-700 dark:text-slate-100 dark:hover:text-teal-300"
              >
                {featured.title}
              </Link>

              <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-slate-600 dark:text-slate-400">
                <MapPin className="h-3 w-3 shrink-0 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                <span className="truncate">
                  {formatLocationLabel(featured.locality, featured.city, featured.state)}
                </span>
              </p>

              <div className="mt-2 flex items-center justify-between border-t border-slate-200/80 pt-2 text-[11px] font-semibold dark:border-slate-700/70">
                <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                  {safeIndex + 1}/{approvedReports.length} · {featured.tracking_id}
                </span>
                <Link
                  href="/explore"
                  className="inline-flex items-center gap-1 text-teal-700 hover:text-teal-800 dark:text-teal-300 dark:hover:text-teal-200"
                >
                  <span>Open Full Map</span>
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
