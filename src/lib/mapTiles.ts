export type MapStyleId = 'voyager' | 'satellite' | 'dark';

export interface MapTilePreset {
  id: MapStyleId;
  label: string;
  url: string;
  attribution: string;
  maxZoom: number;
  subdomains?: string;
}

export const MAP_TILE_PRESETS: readonly MapTilePreset[] = [
  {
    id: 'voyager',
    label: 'Street',
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    subdomains: 'abcd',
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions" target="_blank" rel="noreferrer">CARTO</a>',
    maxZoom: 19,
  },
  {
    id: 'satellite',
    label: 'Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution:
      'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community',
    maxZoom: 19,
  },
  {
    id: 'dark',
    label: 'Radar',
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    subdomains: 'abcd',
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions" target="_blank" rel="noreferrer">CARTO</a>',
    maxZoom: 19,
  },
] as const;

export function getMapTilePreset(styleId: MapStyleId): MapTilePreset {
  return (
    MAP_TILE_PRESETS.find((preset) => preset.id === styleId) ??
    MAP_TILE_PRESETS[0]!
  );
}

export function createLeafletTileLayer(
  L: typeof import('leaflet'),
  styleId: MapStyleId
): import('leaflet').TileLayer {
  const preset = getMapTilePreset(styleId);
  return L.tileLayer(preset.url, {
    attribution: preset.attribution,
    maxZoom: preset.maxZoom,
    ...(preset.subdomains ? { subdomains: preset.subdomains } : {}),
  });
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
