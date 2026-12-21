'use client';

import 'maplibre-gl/dist/maplibre-gl.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Crosshair, ShieldCheck, WifiOff } from 'lucide-react';
import { CivicButton } from '@/components/CivicButton';
import { MapStyleSwitcher, MapZoomHud } from '@/components/MapHud';
import { useTheme } from '@/components/ThemeProvider';
import { buildAnimatedPinHtml, DEFAULT_RANGIA_COORDS } from '@/lib/format';
import { loadMapLibre } from '@/lib/loadMapLibre';
import {
  createCirclePolygonGeoJson,
  getMapStyleInput,
  type MapStyleId,
} from '@/lib/mapTiles';
import { generalizeCoordinates } from '@/lib/privacy';

interface LocationPickerProps {
  lat: number;
  lng: number;
  previewSeed: string;
  onChange: (coords: { lat: number; lng: number }) => void;
}

const PICKER_ZONE_SOURCE = 'civiclens-picker-zone';
const PICKER_ZONE_FILL = 'civiclens-picker-zone-fill';
const PICKER_ZONE_LINE = 'civiclens-picker-zone-line';

export function LocationPicker({
  lat,
  lng,
  previewSeed,
  onChange,
}: LocationPickerProps) {
  const { theme } = useTheme();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import('maplibre-gl').Map | null>(null);
  const exactMarkerRef = useRef<import('maplibre-gl').Marker | null>(null);
  const publicDotMarkerRef = useRef<import('maplibre-gl').Marker | null>(null);
  const onChangeRef = useRef(onChange);
  const initialThemeRef = useRef(theme);
  const prevThemeRef = useRef(theme);
  const isFirstStyleRef = useRef(true);

  const [mapReady, setMapReady] = useState(false);
  const [mapStyle, setMapStyle] = useState<MapStyleId>(() =>
    theme === 'dark' ? 'dark' : 'street'
  );
  const [tilesOffline, setTilesOffline] = useState(false);
  const [locating, setLocating] = useState(false);
  const [geoNotice, setGeoNotice] = useState<string | null>(null);
  const [showCoords, setShowCoords] = useState(false);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const publicPreview = useMemo(
    () => generalizeCoordinates(lat, lng, previewSeed),
    [lat, lng, previewSeed]
  );

  const publicPreviewRef = useRef(publicPreview);
  useEffect(() => {
    publicPreviewRef.current = publicPreview;
  }, [publicPreview]);

  const syncZoneLayer = useCallback((force = false) => {
    const map = mapRef.current;
    if (!map || (!force && !map.isStyleLoaded())) return;

    const { public_lat, public_lng } = publicPreviewRef.current;
    const geojson = {
      type: 'FeatureCollection' as const,
      features: [createCirclePolygonGeoJson(public_lng, public_lat, 200, 48)],
    };

    const existing = map.getSource(PICKER_ZONE_SOURCE) as
      | import('maplibre-gl').GeoJSONSource
      | undefined;

    if (existing) {
      existing.setData(geojson as unknown as Parameters<typeof existing.setData>[0]);
      return;
    }

    map.addSource(PICKER_ZONE_SOURCE, {
      type: 'geojson',
      data: geojson as unknown as import('maplibre-gl').GeoJSONSourceSpecification['data'],
    });

    map.addLayer({
      id: PICKER_ZONE_FILL,
      type: 'fill',
      source: PICKER_ZONE_SOURCE,
      paint: {
        'fill-color': '#0D9488',
        'fill-opacity': 0.18,
      },
    });

    map.addLayer({
      id: PICKER_ZONE_LINE,
      type: 'line',
      source: PICKER_ZONE_SOURCE,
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

    async function initPicker() {
      const container = containerRef.current;
      if (!container) return;

      const maplibregl = await loadMapLibre();
      if (cancelled || !containerRef.current || mapRef.current) return;

      const startStyle: MapStyleId =
        initialThemeRef.current === 'dark' ? 'dark' : 'street';
      const initialPublic = publicPreviewRef.current;
      let errorCount = 0;

      const map = new maplibregl.Map({
        container: containerRef.current,
        style: getMapStyleInput(startStyle),
        // MapLibre uses [lng, lat]
        center: [
          lng || DEFAULT_RANGIA_COORDS.lng,
          lat || DEFAULT_RANGIA_COORDS.lat,
        ],
        zoom: 14,
        maxZoom: 18,
        scrollZoom: false,
        attributionControl: { compact: true },
      });

      map.on('style.load', () => {
        if (cancelled) return;
        errorCount = 0;
        setTilesOffline(false);
        syncZoneLayer(true);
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

      // Teal public center dot
      const dotEl = document.createElement('div');
      dotEl.style.width = '11px';
      dotEl.style.height = '11px';
      dotEl.style.borderRadius = '9999px';
      dotEl.style.backgroundColor = '#0D9488';
      dotEl.style.border = '2px solid #FFFFFF';
      dotEl.style.boxShadow = '0 2px 6px rgba(15,23,42,0.35)';
      dotEl.title = 'Offset public center point';

      const publicDotMarker = new maplibregl.Marker({
        element: dotEl,
        anchor: 'center',
      })
        .setLngLat([initialPublic.public_lng, initialPublic.public_lat])
        .addTo(map);

      // Draggable crimson exact pin (moderators only)
      const exactEl = document.createElement('div');
      exactEl.className = 'civiclens-pin-icon';
      exactEl.innerHTML = buildAnimatedPinHtml('#DC2626', 32, { pulse: true });
      exactEl.title = 'Drag or click map to adjust exact location (Private)';

      const exactMarker = new maplibregl.Marker({
        element: exactEl,
        anchor: 'bottom',
        draggable: true,
      })
        .setLngLat([lng, lat])
        .addTo(map);

      exactMarker.on('dragend', () => {
        const pos = exactMarker.getLngLat();
        onChangeRef.current({
          lat: Number(pos.lat.toFixed(6)),
          lng: Number(pos.lng.toFixed(6)),
        });
      });

      map.on('click', (event: import('maplibre-gl').MapMouseEvent) => {
        onChangeRef.current({
          lat: Number(event.lngLat.lat.toFixed(6)),
          lng: Number(event.lngLat.lng.toFixed(6)),
        });
      });

      mapRef.current = map;
      exactMarkerRef.current = exactMarker;
      publicDotMarkerRef.current = publicDotMarker;
      setMapReady(true);

      resizeTimer = setTimeout(() => {
        map.resize();
      }, 150);
    }

    void initPicker();

    return () => {
      cancelled = true;
      if (resizeTimer !== undefined) clearTimeout(resizeTimer);
      exactMarkerRef.current?.remove();
      exactMarkerRef.current = null;
      publicDotMarkerRef.current?.remove();
      publicDotMarkerRef.current = null;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      isFirstStyleRef.current = true;
      setMapReady(false);
    };
    // Initialize map once; marker & GeoJSON positions sync below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    if (!mapReady) return;
    exactMarkerRef.current?.setLngLat([lng, lat]);
    publicDotMarkerRef.current?.setLngLat([
      publicPreview.public_lng,
      publicPreview.public_lat,
    ]);
    syncZoneLayer();
  }, [lat, lng, publicPreview, mapReady, syncZoneLayer]);

  const handleUseCurrentLocation = () => {
    setGeoNotice(null);
    if (typeof window === 'undefined') return;
    if (!window.isSecureContext) {
      setGeoNotice(
        'Location access requires a secure connection (HTTPS or localhost). Click anywhere on the map or drag the red pin instead.'
      );
      return;
    }
    if (!navigator.geolocation) {
      setGeoNotice(
        'Location services are unavailable in this browser. Tap or drag the map pin manually.'
      );
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const nextLat = Number(position.coords.latitude.toFixed(6));
        const nextLng = Number(position.coords.longitude.toFixed(6));
        onChangeRef.current({ lat: nextLat, lng: nextLng });
        mapRef.current?.flyTo({
          center: [nextLng, nextLat],
          zoom: 15,
          duration: 750,
        });
        setLocating(false);
        setGeoNotice('Pin updated to your approximate current location.');
      },
      (error) => {
        setLocating(false);
        if (error.code === error.PERMISSION_DENIED) {
          setGeoNotice(
            'Location permission was denied. Allow location access in browser settings, or place the red pin directly on the map.'
          );
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          setGeoNotice(
            'Your device could not determine a location right now (no GPS/network fix). Please click the map or drag the red pin manually.'
          );
        } else if (error.code === error.TIMEOUT) {
          setGeoNotice(
            'Location lookup timed out after 10 seconds. Please retry or click directly on the map to set the pin.'
          );
        } else {
          setGeoNotice(
            'Could not read device location right now. You can place the red pin directly on the map.'
          );
        }
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 }
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-600 dark:text-slate-300">
          Click anywhere on the map or drag the red pin to mark the issue site.
        </p>
        <CivicButton
          variant="teal"
          size="sm"
          icon={Crosshair}
          filled
          loading={locating}
          onClick={handleUseCurrentLocation}
        >
          {locating ? 'Locating…' : 'Use My Current Location'}
        </CivicButton>
      </div>

      {geoNotice && (
        <div
          role="status"
          className="civic-neu-inset px-3.5 py-2.5 text-xs text-slate-700 dark:text-slate-200"
        >
          {geoNotice}
        </div>
      )}

      <div className="civic-neu-inset p-2">
        <div className="relative isolate z-0 overflow-hidden rounded-[16px]">
          <div
            ref={containerRef}
            className="civic-map-grid h-[340px] w-full sm:h-[380px]"
            role="application"
            aria-label="Interactive vector location picker with private exact pin and public ~200m privacy zone"
          />

          <div className="pointer-events-none absolute right-2.5 top-2.5 z-10 flex flex-col items-end gap-1.5">
            <MapStyleSwitcher value={mapStyle} onChange={setMapStyle} compact />
            {tilesOffline && (
              <div className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-civic-amber-border bg-civic-amber-bg/95 px-2.5 py-1 text-[10px] font-semibold text-civic-amber dark:border-amber-500/40 dark:bg-amber-950/90 dark:text-amber-300">
                <WifiOff className="h-3 w-3" aria-hidden="true" />
                <span>Offline grid active</span>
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

        <div className="space-y-2 px-2 pb-1 pt-3 text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <span className="inline-flex items-center gap-1.5 font-semibold text-civic-crimson dark:text-red-400">
              <span className="h-2.5 w-2.5 rounded-full bg-civic-crimson" aria-hidden="true" />
              <span>Private — Moderators Only</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-teal-800 dark:text-teal-300">
              <span className="h-2.5 w-2.5 rounded-full border border-dashed border-teal-700 bg-teal-600/30 dark:border-teal-400" aria-hidden="true" />
              <span>Public View — Generalized ~200m Zone</span>
            </span>
          </div>
          <p className="flex items-start gap-1.5 text-slate-700 dark:text-slate-300">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <span>
              Red pin stays private to moderators. Only the teal ~200m
              neighborhood zone is ever shown publicly after approval.
            </span>
          </p>
        </div>
      </div>

      <div>
        <button
          type="button"
          onClick={() => setShowCoords((prev) => !prev)}
          aria-expanded={showCoords}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-500/10 dark:text-sky-300 dark:hover:bg-sky-500/10"
        >
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform ${showCoords ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
          <span>
            {showCoords
              ? 'Hide exact vs. generalized coordinates'
              : 'Show exact vs. generalized coordinates'}
          </span>
        </button>

        {showCoords && (
          <div className="mt-2 grid gap-2 text-[11px] sm:grid-cols-2">
            <div className="rounded-xl border border-rose-300/80 bg-rose-50/75 px-3 py-2 dark:border-rose-500/35 dark:bg-rose-950/35">
              <span className="font-semibold text-rose-700 dark:text-rose-400">
                Private exact pin:
              </span>{' '}
              <span className="font-mono tabular-nums text-civic-ink dark:text-slate-100">
                {lat.toFixed(5)}° N, {lng.toFixed(5)}° E
              </span>
            </div>
            <div className="rounded-xl border border-teal-300/80 bg-teal-50/75 px-3 py-2 dark:border-teal-500/35 dark:bg-teal-950/35">
              <span className="font-semibold text-teal-800 dark:text-teal-300">
                Public zone center:
              </span>{' '}
              <span className="font-mono tabular-nums text-civic-ink dark:text-slate-100">
                {publicPreview.public_lat.toFixed(5)}° N,{' '}
                {publicPreview.public_lng.toFixed(5)}° E
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
