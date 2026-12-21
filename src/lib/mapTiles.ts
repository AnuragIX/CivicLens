import type { StyleSpecification } from 'maplibre-gl';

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
export const CARTO_DARK_FALLBACK_STYLE =
  'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';

export const SATELLITE_STYLE_SPEC: StyleSpecification = {
  version: 8,
  sources: {
    'esri-world-imagery': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      attribution:
        'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics',
      maxzoom: 19,
    },
    'carto-voyager-labels': {
      type: 'raster',
      tiles: [
        'https://a.basemaps.cartocdn.com/rastertiles/voyager_only_labels/{z}/{x}/{y}@2x.png',
      ],
      tileSize: 256,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions" target="_blank" rel="noreferrer">CARTO</a>',
      maxzoom: 19,
    },
  },
  layers: [
    {
      id: 'esri-world-imagery-layer',
      type: 'raster',
      source: 'esri-world-imagery',
    },
    {
      id: 'carto-voyager-labels-layer',
      type: 'raster',
      source: 'carto-voyager-labels',
      paint: {
        'raster-opacity': 0.92,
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

export function sanitizeImageSrcForPopup(raw: string | null): string | null {
  if (!raw) return null;
  if (raw.startsWith('data:image/')) return raw;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
