import type { StyleSpecification } from 'maplibre-gl';
import { createSeedReports } from '@/lib/seedData';

export type MapStyleId = 'street' | 'satellite' | 'dark';

export interface MapStyleOption {
  id: MapStyleId;
  label: string;
}

export const MAP_STYLE_OPTIONS: readonly MapStyleOption[] = [
  { id: 'street', label: 'Map' },
  { id: 'satellite', label: 'Sat' },
  { id: 'dark', label: 'Dark' },
] as const;

export const OPENFREEMAP_LIBERTY_STYLE =
  'https://tiles.openfreemap.org/styles/liberty';
export const OPENFREEMAP_DARK_STYLE =
  'https://tiles.openfreemap.org/styles/dark';
export const OPENFREEMAP_FIORD_FALLBACK_STYLE =
  'https://tiles.openfreemap.org/styles/fiord';

export const SATELLITE_STYLE_SPEC: StyleSpecification = {
  version: 8,
  sources: {
    'esri-world-imagery': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      attribution: 'Tiles &copy; Esri',
      // Verified for Rangia, Assam: real imagery up to z18 (z19 returns 2.5KB placeholder); cap at 17 and let MapLibre overzoom cleanly.
      maxzoom: 17,
    },
    'esri-boundaries-places': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      attribution: 'Tiles &copy; Esri',
      // Crisp labels up to z15 (z18/z19 return empty 875B tiles).
      maxzoom: 15,
    },
  },
  layers: [
    {
      id: 'esri-world-imagery-layer',
      type: 'raster',
      source: 'esri-world-imagery',
    },
    {
      id: 'esri-boundaries-places-layer',
      type: 'raster',
      source: 'esri-boundaries-places',
      paint: {
        'raster-opacity': 0.94,
      },
    },
  ],
};

export function getMapStyleInput(
  styleId: MapStyleId
): string | StyleSpecification {
  if (styleId === 'dark') return OPENFREEMAP_DARK_STYLE;
  if (styleId === 'satellite') return SATELLITE_STYLE_SPEC;
  return OPENFREEMAP_LIBERTY_STYLE;
}

export interface SimplePolygonFeature {
  type: 'Feature';
  properties: Record<string, string | number | boolean>;
  geometry: {
    type: 'Polygon';
    coordinates: [number, number][][];
  };
}

export interface SimpleLineFeature {
  type: 'Feature';
  properties: Record<string, string | number | boolean>;
  geometry: {
    type: 'LineString';
    coordinates: [number, number][];
  };
}

export interface SimpleFeatureCollection<T> {
  type: 'FeatureCollection';
  features: T[];
}

/**
 * Generates an accurate geodesic circular polygon in GeoJSON [lng, lat] order
 * for GPU-rendered ~200m privacy zone overlays inside MapLibre GL JS.
 */
export function createCirclePolygonGeoJson(
  lng: number,
  lat: number,
  radiusMeters = 200,
  steps = 48,
  properties: Record<string, string | number | boolean> = {}
): SimplePolygonFeature {
  const earthRadius = 6_371_000;
  const latRad = (lat * Math.PI) / 180;
  const lngRad = (lng * Math.PI) / 180;
  const angularDist = radiusMeters / earthRadius;

  const ring: [number, number][] = [];
  for (let i = 0; i <= steps; i += 1) {
    const bearing = (i / steps) * 2 * Math.PI;
    const destLatRad = Math.asin(
      Math.sin(latRad) * Math.cos(angularDist) +
        Math.cos(latRad) * Math.sin(angularDist) * Math.cos(bearing)
    );
    const destLngRad =
      lngRad +
      Math.atan2(
        Math.sin(bearing) * Math.sin(angularDist) * Math.cos(latRad),
        Math.cos(angularDist) - Math.sin(latRad) * Math.sin(destLatRad)
      );

    ring.push([
      Number(((destLngRad * 180) / Math.PI).toFixed(6)),
      Number(((destLatRad * 180) / Math.PI).toFixed(6)),
    ]);
  }

  return {
    type: 'Feature',
    properties,
    geometry: {
      type: 'Polygon',
      coordinates: [ring],
    },
  };
}

export function createOffsetLineGeoJson(
  fromLng: number,
  fromLat: number,
  toLng: number,
  toLat: number
): SimpleFeatureCollection<SimpleLineFeature> {
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'LineString',
          coordinates: [
            [fromLng, fromLat],
            [toLng, toLat],
          ],
        },
      },
    ],
  };
}

let cachedAllowedDemoSvgs: Set<string> | null = null;

function getAllowedDemoSvgs(): Set<string> {
  if (!cachedAllowedDemoSvgs) {
    cachedAllowedDemoSvgs = new Set(
      createSeedReports()
        .map((r) => r.image_data?.trim())
        .filter((val): val is string => Boolean(val && val.startsWith('data:image/svg+xml')))
    );
  }
  return cachedAllowedDemoSvgs;
}

export function sanitizeImageSrcForPopup(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();

  // Allow strictly base64-encoded raster images
  if (/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=\s]+$/i.test(trimmed)) {
    return trimmed;
  }

  // Allow strictly exact built-in offline demo SVG illustrations (blocks injected SVG payloads)
  if (getAllowedDemoSvgs().has(trimmed)) {
    return trimmed;
  }

  // Allow safe same-origin absolute paths (reject protocol-relative '//...')
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
