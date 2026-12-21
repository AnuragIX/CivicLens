let cachedMapLibre: typeof import('maplibre-gl') | null = null;
let workerConfigured = false;

/**
 * Loads MapLibre GL JS dynamically on the client and sets the explicit v6
 * Web Worker URL copied into /public/maplibre/ before creating any map.
 */
export async function loadMapLibre(): Promise<typeof import('maplibre-gl')> {
  if (!cachedMapLibre) {
    cachedMapLibre = await import('maplibre-gl');
  }
  if (!workerConfigured && typeof window !== 'undefined') {
    cachedMapLibre.setWorkerUrl('/maplibre/maplibre-gl-worker.mjs');
    workerConfigured = true;
  }
  return cachedMapLibre;
}
