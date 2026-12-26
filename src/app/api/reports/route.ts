import { NextResponse } from 'next/server';
import { createServerSupabaseAdmin } from '@/lib/adminAuth';
import { detectRasterMimeFromBytes } from '@/lib/imageValidation';
import {
  generateTrackingId,
  generateUuid,
  generalizeCoordinates,
} from '@/lib/privacy';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import {
  REPORT_CATEGORIES,
  REPORT_SEVERITIES,
  type AiScreeningResult,
  type AiVerdict,
  type CivicReport,
  type ReportCategory,
  type ReportSeverity,
} from '@/lib/types';

export const runtime = 'nodejs';

const MAX_REPORT_BODY_BYTES = 2 * 1024 * 1024; // 2 MB
const SUBMIT_RATE_LIMIT_MAX = 12;
const SUBMIT_RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };

const VALID_VERDICTS = new Set<AiVerdict>([
  'LIKELY_VALID',
  'NEEDS_REVIEW',
  'FLAGGED_SUSPICIOUS',
]);

function sanitizeScreening(raw: unknown): AiScreeningResult {
  const fallback: AiScreeningResult = {
    verdict: 'NEEDS_REVIEW',
    confidence: 0.5,
    flags: [],
    summary:
      'Automated pre-screening pending; human moderator review required before publishing.',
    mode: 'FALLBACK_HEURISTIC',
  };
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;
  const verdict =
    typeof obj.verdict === 'string' && VALID_VERDICTS.has(obj.verdict as AiVerdict)
      ? (obj.verdict as AiVerdict)
      : 'NEEDS_REVIEW';
  const rawConf = typeof obj.confidence === 'number' ? obj.confidence : Number(obj.confidence);
  const confidence = Number.isFinite(rawConf)
    ? Number(Math.max(0, Math.min(1, rawConf > 1 ? rawConf / 100 : rawConf)).toFixed(2))
    : 0.5;
  const flags = Array.isArray(obj.flags)
    ? obj.flags
        .filter((item): item is string => typeof item === 'string')
        .map((item) => item.replace(/[<>]/g, '').trim().slice(0, 120))
        .filter(Boolean)
        .slice(0, 4)
    : [];
  const summary =
    typeof obj.summary === 'string' && obj.summary.trim().length > 0
      ? obj.summary.replace(/[<>]/g, '').trim().slice(0, 300)
      : fallback.summary;
  const mode = obj.mode === 'GEMINI_VISION' ? 'GEMINI_VISION' : 'FALLBACK_HEURISTIC';
  return { verdict, confidence, flags, summary, mode };
}

function validateRasterImageDataUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (/^data:image\/svg\+xml/i.test(trimmed)) return null;
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([\s\S]+)$/i.exec(trimmed);
  if (!match) return null;
  const base64 = (match[2] ?? '').replace(/\s+/g, '');
  if (!base64 || !/^[A-Za-z0-9+/=]+$/.test(base64)) return null;
  const headerSlice = base64.slice(0, 24);
  const headerBytes = Uint8Array.from(Buffer.from(headerSlice, 'base64'));
  const detectedMime = detectRasterMimeFromBytes(headerBytes);
  if (!detectedMime) return null;
  return `data:${detectedMime};base64,${base64}`;
}

export async function POST(request: Request) {
  try {
    const contentLengthHeader = request.headers.get('content-length');
    if (contentLengthHeader && Number(contentLengthHeader) > MAX_REPORT_BODY_BYTES) {
      return NextResponse.json(
        { error: 'Submission payload exceeds 2 MB limit' },
        { status: 413, headers: NO_STORE_HEADERS }
      );
    }

    const ip = getClientIp(request);
    const limit = checkRateLimit(
      `submit-report:${ip}`,
      SUBMIT_RATE_LIMIT_MAX,
      SUBMIT_RATE_LIMIT_WINDOW_MS
    );
    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'Too many submissions. Please wait before submitting again.' },
        {
          status: 429,
          headers: {
            ...NO_STORE_HEADERS,
            'Retry-After': String(limit.retryAfterSeconds),
          },
        }
      );
    }

    const rawBody = await request.text();
    if (!rawBody) {
      return NextResponse.json(
        { error: 'Empty submission payload' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    if (Buffer.byteLength(rawBody, 'utf8') > MAX_REPORT_BODY_BYTES) {
      return NextResponse.json(
        { error: 'Submission payload exceeds 2 MB limit' },
        { status: 413, headers: NO_STORE_HEADERS }
      );
    }

    let body: Record<string, unknown>;
    try {
      const parsed: unknown = JSON.parse(rawBody);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return NextResponse.json(
          { error: 'Invalid submission payload' },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      body = parsed as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { error: 'Malformed JSON payload' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    // Explicitly block forged status fields (mass-assignment defense)
    if (body.status !== undefined && body.status !== 'PENDING_VERIFICATION') {
      return NextResponse.json(
        { error: 'Clients cannot assign report approval status' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const description =
      typeof body.description === 'string' ? body.description.trim() : '';
    const category =
      typeof body.category === 'string' ? body.category.trim() : '';
    const severity =
      typeof body.severity === 'string' ? body.severity.trim() : '';
    const locality =
      typeof body.locality === 'string' ? body.locality.trim() : '';
    const city = typeof body.city === 'string' ? body.city.trim() : '';
    const state = typeof body.state === 'string' ? body.state.trim() : '';
    const exactLat = Number(body.exact_lat);
    const exactLng = Number(body.exact_lng);
    const exifStripped = body.exif_stripped === true;

    if (title.length < 4 || title.length > 140) {
      return NextResponse.json(
        { error: 'Title must be between 4 and 140 characters' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    if (description.length < 10 || description.length > 2000) {
      return NextResponse.json(
        { error: 'Description must be between 10 and 2000 characters' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    if (!REPORT_CATEGORIES.includes(category as ReportCategory)) {
      return NextResponse.json(
        { error: 'Invalid civic category' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    if (!REPORT_SEVERITIES.includes(severity as ReportSeverity)) {
      return NextResponse.json(
        { error: 'Invalid severity level' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    if (locality.length < 3 || locality.length > 160) {
      return NextResponse.json(
        { error: 'Locality must be between 3 and 160 characters' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    if (city.length < 2 || city.length > 80 || state.length < 2 || state.length > 80) {
      return NextResponse.json(
        { error: 'Valid city and state names are required' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    if (
      !Number.isFinite(exactLat) ||
      exactLat < -90 ||
      exactLat > 90 ||
      !Number.isFinite(exactLng) ||
      exactLng < -180 ||
      exactLng > 180
    ) {
      return NextResponse.json(
        { error: 'Valid coordinates are required' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    if (!exifStripped) {
      return NextResponse.json(
        { error: 'EXIF stripping verification is required' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const validatedImage = validateRasterImageDataUrl(body.image_data);
    if (!validatedImage) {
      return NextResponse.json(
        { error: 'Valid raster image (JPEG, PNG, or WebP) is required' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const supabase = createServerSupabaseAdmin();
    if (!supabase) {
      return NextResponse.json(
        { cloudConfigured: false },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    }

    const now = new Date().toISOString();
    const id = generateUuid();
    const tracking_id = generateTrackingId();
    const { public_lat, public_lng } = generalizeCoordinates(
      exactLat,
      exactLng,
      tracking_id
    );
    const aiScreening = sanitizeScreening(body.ai_screening);

    const record: CivicReport = {
      id,
      tracking_id,
      title,
      description,
      category: category as ReportCategory,
      severity: severity as ReportSeverity,
      locality,
      city,
      state,
      exact_lat: exactLat,
      exact_lng: exactLng,
      public_lat,
      public_lng,
      // Kept privately in civic_reports until human approval moves it to Storage
      image_data: validatedImage,
      exif_stripped: true,
      status: 'PENDING_VERIFICATION',
      public_progress: 'Reported & Verified',
      ai_screening: aiScreening,
      rejection_reason: null,
      upvotes: 0,
      audit_log: [
        {
          timestamp: now,
          action: 'Report submitted anonymously (EXIF stripped)',
          actor: 'Citizen',
          note: 'Held in private review queue; public coordinates generalized server-side.',
        },
        {
          timestamp: now,
          action: 'Automated pre-screening completed',
          actor: 'AI Screener',
          note: `Advisory verdict: ${aiScreening.verdict} (${Math.round(aiScreening.confidence * 100)}% confidence).`,
        },
      ],
      created_at: now,
      updated_at: now,
    };

    const { error } = await supabase.from('civic_reports').insert(record);
    if (error) {
      console.error('[api/reports] Supabase insert failed:', {
        code: error.code,
        message: error.message,
        hint: error.hint,
      });
      return NextResponse.json(
        { error: 'Unable to save report to cloud database right now. Please retry.' },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    // Never return exact_lat, exact_lng, or unapproved image data
    return NextResponse.json(
      {
        cloudConfigured: true,
        tracking_id,
        status: 'PENDING_VERIFICATION',
      },
      { status: 201, headers: NO_STORE_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: 'Submission service unavailable' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
