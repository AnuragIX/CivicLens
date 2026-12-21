'use client';

import 'leaflet/dist/leaflet.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Crosshair, ShieldCheck, WifiOff } from 'lucide-react';
import { CivicButton } from '@/components/CivicButton';
import { MapStyleSwitcher, MapZoomHud } from '@/components/MapHud';
import { buildAnimatedPinHtml, DEFAULT_RANGIA_COORDS } from '@/lib/format';
import { createLeafletTileLayer, type MapStyleId } from '@/lib/mapTiles';
import { generalizeCoordinates } from '@/lib/privacy';

interface LocationPickerProps {
  lat: number;
  lng: number;
  previewSeed: string;
  onChange: (coords: { lat: number; lng: number }) => void;
}

export function LocationPicker({
  lat,
  lng,
  previewSeed,
  onChange,
}: LocationPickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import('leaflet').Map | null>(null);
  const tileLayerRef = useRef<import('leaflet').TileLayer | null>(null);
  const leafletRef = useRef<typeof import('leaflet') | null>(null);
  const exactMarkerRef = useRef<import('leaflet').Marker | null>(null);
  const publicCircleRef = useRef<import('leaflet').Circle | null>(null);
  const publicCenterDotRef = useRef<import('leaflet').CircleMarker | null>(null);
  const onChangeRef = useRef(onChange);

  const [mapReady, setMapReady] = useState(false);
  const [mapStyle, setMapStyle] = useState<MapStyleId>('voyager');
  const [tilesOffline, setTilesOffline] = useState(false);
  const [locating, setLocating] = useState(false);
  const [geoNotice, setGeoNotice] = useState<string | null>(null);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const publicPreview = useMemo(
    () => generalizeCoordinates(lat, lng, previewSeed),
    [lat, lng, previewSeed]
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

    async function initPicker() {
      const container = containerRef.current;
      if (!container) return;

      const L = await import('leaflet');
      if (cancelled || !containerRef.current) return;

      const containerEl = containerRef.current as HTMLDivElement & {
        _leaflet_id?: number;
      };
      if (containerEl._leaflet_id || mapRef.current) return;

      leafletRef.current = L;
      const initialPublic = generalizeCoordinates(lat, lng, previewSeed);

      const map = L.map(containerEl, {
        center: [lat || DEFAULT_RANGIA_COORDS.lat, lng || DEFAULT_RANGIA_COORDS.lng],
        zoom: 14,
        scrollWheelZoom: false,
        zoomControl: false,
      });

      mapRef.current = map;
      attachTileLayer('voyager');

      const publicCircle = L.circle(
        [initialPublic.public_lat, initialPublic.public_lng],
        {
          radius: 200,
          color: '#0D9488',
          weight: 2,
          dashArray: '5 5',
          opacity: 0.85,
          fillColor: '#0D9488',
          fillOpacity: 0.16,
        }
      )
        .bindTooltip('Public View — Generalized ~200m Zone', {
          direction: 'top',
          sticky: true,
        })
        .addTo(map);

      const publicCenterDot = L.circleMarker(
        [initialPublic.public_lat, initialPublic.public_lng],
        {
          radius: 4.5,
          color: '#FFFFFF',
          weight: 1.5,
          fillColor: '#0D9488',
          fillOpacity: 0.95,
        }
      )
        .bindTooltip('Offset public center point', { direction: 'top' })
        .addTo(map);

      const exactIcon = L.divIcon({
        className: 'civiclens-pin-icon',
        html: buildAnimatedPinHtml('#DC2626', 32, { pulse: true }),
        iconSize: [32, 40],
        iconAnchor: [16, 38],
      });

      const exactMarker = L.marker([lat, lng], {
        icon: exactIcon,
        draggable: true,
        title: 'Drag or click map to adjust exact location (Private)',
      })
        .bindTooltip('Private — Moderators Only', { direction: 'top' })
        .addTo(map);

      exactMarker.on('dragend', () => {
        const pos = exactMarker.getLatLng();
        onChangeRef.current({
          lat: Number(pos.lat.toFixed(6)),
          lng: Number(pos.lng.toFixed(6)),
        });
      });

      map.on('click', (event: import('leaflet').LeafletMouseEvent) => {
        onChangeRef.current({
          lat: Number(event.latlng.lat.toFixed(6)),
          lng: Number(event.latlng.lng.toFixed(6)),
        });
      });

      exactMarkerRef.current = exactMarker;
      publicCircleRef.current = publicCircle;
      publicCenterDotRef.current = publicCenterDot;
      setMapReady(true);

      resizeTimer = setTimeout(() => {
        map.invalidateSize();
      }, 150);
    }

    void initPicker();

    return () => {
      cancelled = true;
      if (resizeTimer !== undefined) clearTimeout(resizeTimer);
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      tileLayerRef.current = null;
      leafletRef.current = null;
      exactMarkerRef.current = null;
      publicCircleRef.current = null;
      publicCenterDotRef.current = null;
      setMapReady(false);
    };
    // Intentionally initialize map once on mount; position updates run below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!mapReady) return;
    attachTileLayer(mapStyle);
  }, [mapStyle, mapReady, attachTileLayer]);

  useEffect(() => {
    if (!mapReady) return;
    exactMarkerRef.current?.setLatLng([lat, lng]);
    publicCircleRef.current?.setLatLng([
      publicPreview.public_lat,
      publicPreview.public_lng,
    ]);
    publicCenterDotRef.current?.setLatLng([
      publicPreview.public_lat,
      publicPreview.public_lng,
    ]);
  }, [lat, lng, publicPreview, mapReady]);

  const handleUseCurrentLocation = () => {
    setGeoNotice(null);
    if (typeof window === 'undefined' || !navigator.geolocation) {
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
        mapRef.current?.flyTo([nextLat, nextLng], 15, { duration: 0.75 });
        setLocating(false);
        setGeoNotice('Pin updated to your current GPS position.');
      },
      (error) => {
        setLocating(false);
        if (error.code === error.PERMISSION_DENIED) {
          setGeoNotice(
            'Location permission was declined. Click anywhere on the map or drag the red pin instead.'
          );
        } else {
          setGeoNotice(
            'Could not read device GPS right now. You can place the red pin directly on the map.'
          );
        }
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 30_000 }
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-civic-muted">
          Click anywhere on the map or drag the red pin to mark the issue site.
        </p>
        <CivicButton
          variant="teal"
          size="sm"
          icon={Crosshair}
          loading={locating}
          onClick={handleUseCurrentLocation}
        >
          {locating ? 'Locating…' : 'Use My Current Location'}
        </CivicButton>
      </div>

      {geoNotice && (
        <div
          role="status"
          className="civic-neu-inset px-3.5 py-2.5 text-xs text-slate-700"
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
            aria-label="Interactive location picker with private exact pin and public ~200m privacy zone"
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
              <div className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-civic-amber-border bg-civic-amber-bg/95 px-2.5 py-1 text-[10px] font-semibold text-civic-amber">
                <WifiOff className="h-3 w-3" aria-hidden="true" />
                <span>Offline grid active</span>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-2 px-2 pb-1 pt-3 text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <span className="inline-flex items-center gap-1.5 font-semibold text-civic-crimson">
              <span className="h-2.5 w-2.5 rounded-full bg-civic-crimson" aria-hidden="true" />
              <span>Private — Moderators Only</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-teal-800">
              <span className="h-2.5 w-2.5 rounded-full border border-dashed border-teal-700 bg-teal-600/30" aria-hidden="true" />
              <span>Public View — Generalized ~200m Zone</span>
            </span>
          </div>
          <p className="flex items-start gap-1.5 text-slate-700">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700" aria-hidden="true" />
            <span>
              Red pin stays private to moderators. Only the teal ~200m
              neighborhood zone is ever shown publicly after approval.
            </span>
          </p>
        </div>
      </div>

      <div className="grid gap-2 text-[11px] sm:grid-cols-2">
        <div className="rounded-lg border border-civic-crimson-border/60 bg-civic-crimson-bg/50 px-3 py-2">
          <span className="font-semibold text-civic-crimson">Private exact pin:</span>{' '}
          <span className="font-mono tabular-nums text-civic-ink">
            {lat.toFixed(5)}° N, {lng.toFixed(5)}° E
          </span>
        </div>
        <div className="rounded-lg border border-civic-teal-border bg-civic-teal-bg/60 px-3 py-2">
          <span className="font-semibold text-civic-teal">Public zone center:</span>{' '}
          <span className="font-mono tabular-nums text-civic-ink">
            {publicPreview.public_lat.toFixed(5)}° N,{' '}
            {publicPreview.public_lng.toFixed(5)}° E
          </span>
        </div>
      </div>
    </div>
  );
}
