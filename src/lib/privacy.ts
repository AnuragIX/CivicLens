import { detectRasterMimeFromBytes } from '@/lib/imageValidation';
import type {
  CivicReport,
  PublicCivicReport,
  TrackingReportSummary,
} from '@/lib/types';

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_RAW_IMAGE_BYTES = 12 * 1024 * 1024; // 12 MB
const MAX_OUTPUT_WIDTH = 1200;
const MAX_OUTPUT_HEIGHT = 1600;
const JPEG_QUALITY = 0.78;
const TRACKING_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

export interface StrippedImageResult {
  dataUrl: string;
  originalSizeKB: number;
  cleanedSizeKB: number;
  exifStripped: true;
}

function estimateDataUrlKB(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return 0;
  const base64 = dataUrl.slice(commaIdx + 1);
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  const bytes = Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
  return Math.max(1, Math.round((bytes / 1024) * 10) / 10);
}

async function decodeImageSource(
  file: File
): Promise<{ width: number; height: number; draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void; cleanup: () => void }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, {
        imageOrientation: 'from-image',
      });
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fall through to HTMLImageElement decode for older mobile browsers
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('Could not decode the selected image file.'));
      element.src = objectUrl;
    });
    return {
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

/**
 * Redraws an uploaded image onto an HTML5 Canvas at max 1200px width and
 * re-encodes as JPEG (q=0.78), destroying all EXIF GPS, camera, and timestamp metadata.
 */
export async function stripImageExifAndCompress(
  file: File
): Promise<StrippedImageResult> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    throw new Error('EXIF stripping must run in the browser.');
  }
  if (file.type === 'image/svg+xml' || /\.svg$/i.test(file.name)) {
    throw new Error('SVG files are not permitted. Please upload a JPG, PNG, or WebP photograph.');
  }
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error('Please upload a JPG, PNG, or WebP photograph.');
  }
  if (file.size > MAX_RAW_IMAGE_BYTES) {
    throw new Error('Image exceeds the 12 MB limit. Please choose a smaller photo.');
  }

  // Verify real raster magic bytes before passing to browser decoder
  const headerBuffer = await file.slice(0, 12).arrayBuffer();
  const detectedMime = detectRasterMimeFromBytes(new Uint8Array(headerBuffer));
  if (!detectedMime) {
    throw new Error('Selected file is not a valid JPG, PNG, or WebP photograph.');
  }

  const originalSizeKB = Math.max(1, Math.round((file.size / 1024) * 10) / 10);
  const decoded = await decodeImageSource(file);

  try {
    if (decoded.width <= 0 || decoded.height <= 0) {
      throw new Error('The selected image appears empty or corrupted.');
    }

    const widthRatio = decoded.width > MAX_OUTPUT_WIDTH ? MAX_OUTPUT_WIDTH / decoded.width : 1;
    const heightRatio =
      decoded.height * widthRatio > MAX_OUTPUT_HEIGHT
        ? MAX_OUTPUT_HEIGHT / (decoded.height * widthRatio)
        : 1;
    const scale = widthRatio * heightRatio;

    const targetWidth = Math.max(1, Math.round(decoded.width * scale));
    const targetHeight = Math.max(1, Math.round(decoded.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is unavailable in this browser.');
    }

    // Paint a neutral white backing so transparent PNGs re-encode cleanly to JPEG
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    decoded.draw(ctx, targetWidth, targetHeight);

    const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
    // Free pixel buffers promptly on mobile devices
    canvas.width = 0;
    canvas.height = 0;

    return {
      dataUrl,
      originalSizeKB,
      cleanedSizeKB: estimateDataUrlKB(dataUrl),
      exifStripped: true,
    };
  } finally {
    decoded.cleanup();
  }
}

/** Deterministic 32-bit FNV-1a hash with avalanche mixing */
function hashSeed(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b);
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0xc2b2ae35);
  hash ^= hash >>> 16;
  return hash >>> 0;
}

/**
 * Deterministically offsets exact coordinates by 90-160 meters using a seeded hash
 * so public pins stay stable across reloads and the real hazard always remains
 * inside the ~200m generalized public circle without revealing a doorstep.
 */
export function generalizeCoordinates(
  lat: number,
  lng: number,
  seed: string
): { public_lat: number; public_lng: number } {
  const safeLat = Number.isFinite(lat) ? lat : 26.4396;
  const safeLng = Number.isFinite(lng) ? lng : 91.6285;

  const h1 = hashSeed(`${seed}:angle`);
  const h2 = hashSeed(`${seed}:radius`);

  const u1 = h1 / 0x100000000;
  const u2 = h2 / 0x100000000;

  const angle = u1 * 2 * Math.PI;
  const radiusMeters = 90 + u2 * 70; // [90m, 160m) — inside 200m public circle

  const latOffset = (radiusMeters * Math.cos(angle)) / 111_320;
  const cosLat = Math.max(Math.abs(Math.cos((safeLat * Math.PI) / 180)), 0.01);
  const lngOffset = (radiusMeters * Math.sin(angle)) / (111_320 * cosLat);

  return {
    public_lat: Number((safeLat + latOffset).toFixed(5)),
    public_lng: Number((safeLng + lngOffset).toFixed(5)),
  };
}

function getRandomByte(): number {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    const buf = new Uint8Array(1);
    globalThis.crypto.getRandomValues(buf);
    return buf[0] ?? Math.floor(Math.random() * 256);
  }
  return Math.floor(Math.random() * 256);
}

/** Generates a readable Tracking ID such as CL-2026-4K9P */
export function generateTrackingId(): string {
  let suffix = '';
  for (let i = 0; i < 4; i += 1) {
    suffix += TRACKING_ALPHABET.charAt(getRandomByte() % TRACKING_ALPHABET.length);
  }
  return `CL-2026-${suffix}`;
}

/** Safe UUID v4 helper that also works in non-HTTPS LAN exhibition previews */
export function generateUuid(): string {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  for (let i = 0; i < 16; i += 1) {
    bytes[i] = getRandomByte();
  }
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * Strictly projects a full CivicReport into a PublicCivicReport.
 * Uses an explicit allowlist so exact coordinates and internal admin fields can never leak,
 * and ensures photographic evidence is null unless status is APPROVED.
 */
export function toPublicReport(report: CivicReport): PublicCivicReport {
  return {
    id: report.id,
    tracking_id: report.tracking_id,
    title: report.title,
    description: report.description,
    category: report.category,
    severity: report.severity,
    locality: report.locality,
    city: report.city,
    state: report.state,
    public_lat: report.public_lat,
    public_lng: report.public_lng,
    image_data: report.status === 'APPROVED' ? report.image_data : null,
    exif_stripped: report.exif_stripped,
    status: report.status,
    public_progress: report.public_progress,
    upvotes: report.upvotes,
    created_at: report.created_at,
    updated_at: report.updated_at,
  };
}

/**
 * Strictly projects a CivicReport into a sanitized TrackingReportSummary.
 * Unapproved or rejected records never expose image evidence or exact coordinates.
 */
export function toTrackingSummary(report: CivicReport): TrackingReportSummary {
  return {
    tracking_id: report.tracking_id,
    title: report.title,
    category: report.category,
    severity: report.severity,
    locality: report.locality,
    city: report.city,
    state: report.state,
    status: report.status,
    public_progress: report.public_progress,
    image_data: report.status === 'APPROVED' ? report.image_data : null,
    exif_stripped: report.exif_stripped,
    rejection_reason: report.status === 'REJECTED' ? report.rejection_reason : null,
    upvotes: report.upvotes,
    timeline: report.audit_log.map((entry) => ({
      timestamp: entry.timestamp,
      action: entry.action,
      actor: entry.actor,
    })),
    created_at: report.created_at,
    updated_at: report.updated_at,
  };
}

export function formatConfidencePercent(confidence: number): string {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(confidence) ? confidence : 0));
  return `${Math.round(clamped * 100)}%`;
}
