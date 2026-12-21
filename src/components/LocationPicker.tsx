'use client';

import 'leaflet/dist/leaflet.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Crosshair, Loader2, ShieldCheck, WifiOff } from 'lucide-react';
import { buildPinSvgMarkup, DEFAULT_RANGIA_COORDS } from '@/lib/format';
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
  const exactMarkerRef = useRef<import('leaflet').Marker | null>(null);
  const publicCircleRef = useRef<import('leaflet').Circle | null>(null);
  const publicCenterDotRef = useRef<import('leaflet').CircleMarker | null>(null);
  const onChangeRef = useRef(onChange);
  const [mapReady, setMapReady] = useState(false);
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

      const initialPublic = generalizeCoordinates(lat, lng, previewSeed);

      const map = L.map(containerEl, {
        center: [lat || DEFAULT_RANGIA_COORDS.lat, lng || DEFAULT_RANGIA_COORDS.lng],
        zoom: 14,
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

      // Translucent teal ~200m public privacy zone
      const publicCircle = L.circle(
        [initialPublic.public_lat, initialPublic.public_lng],
        {
          radius: 200,
          color: '#0D9488',
          weight: 2,
          opacity: 0.75,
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

      // Draggable crimson exact pin (moderators only)
      const exactIcon = L.divIcon({
        className: 'civiclens-pin-icon',
        html: buildPinSvgMarkup('#DC2626', 32),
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

      mapRef.current = map;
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
      if (resizeTimer !== undefined) {
        clearTimeout(resizeTimer);
      }
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      exactMarkerRef.current = null;
      publicCircleRef.current = null;
      publicCenterDotRef.current = null;
      setMapReady(false);
    };
    // Intentionally initialize map once on mount; position updates run in the effect below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Synchronize exact marker and generalized public ~200m zone smoothly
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
        mapRef.current?.setView([nextLat, nextLng], 15, { animate: true });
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
        <button
          type="button"
          onClick={handleUseCurrentLocation}
          disabled={locating}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-civic-border bg-civic-surface px-3.5 text-xs font-semibold text-civic-navy transition-colors hover:border-civic-navy hover:bg-slate-50 disabled:opacity-60"
        >
          {locating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>{locating ? 'Locating…' : 'Use My Current Location'}</span>
        </button>
      </div>

      {geoNotice && (
        <div
          role="status"
          className="rounded-lg border border-civic-border bg-civic-canvas px-3 py-2 text-xs text-civic-muted"
        >
          {geoNotice}
        </div>
      )}

      <div className="relative isolate z-0 overflow-hidden rounded-xl border border-civic-border bg-civic-surface">
        <div
          ref={containerRef}
          className="civic-map-grid h-[340px] w-full sm:h-[380px]"
          role="application"
          aria-label="Interactive location picker with private exact pin and public ~200m privacy zone"
        />

        {tilesOffline && (
          <div className="pointer-events-none absolute right-3 top-3 z-[500] inline-flex items-center gap-1.5 rounded-full border border-civic-amber-border bg-civic-amber-bg/95 px-2.5 py-1 text-[11px] font-semibold text-civic-amber">
            <WifiOff className="h-3 w-3" aria-hidden="true" />
            <span>Offline grid active</span>
          </div>
        )}

        <div className="space-y-2 border-t border-civic-border bg-civic-canvas px-3.5 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <span className="inline-flex items-center gap-1.5 font-semibold text-civic-crimson">
              <span className="h-2.5 w-2.5 rounded-full bg-civic-crimson" aria-hidden="true" />
              <span>Private — Moderators Only</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-civic-teal">
              <span className="h-2.5 w-2.5 rounded-full border border-civic-teal bg-civic-teal/30" aria-hidden="true" />
              <span>Public View — Generalized ~200m Zone</span>
            </span>
          </div>
          <p className="flex items-start gap-1.5 text-civic-muted">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-civic-teal" aria-hidden="true" />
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
