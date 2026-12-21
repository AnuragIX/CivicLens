import { NextResponse } from 'next/server';
import {
  REPORT_CATEGORIES,
  type AiScreeningResult,
  type AiVerdict,
} from '@/lib/types';

export const runtime = 'nodejs';

const MAX_REQUEST_BYTES = 6 * 1024 * 1024; // 6 MB safety cap
const GEMINI_TIMEOUT_MS = 8000;
const GEMINI_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

interface ScreenImagePayload {
  imageDataUrl?: unknown;
  title?: unknown;
  category?: unknown;
  description?: unknown;
  locality?: unknown;
}

interface ParsedImageData {
  mimeType: string;
  base64: string;
  approxBytes: number;
}

const VALID_VERDICTS = new Set<AiVerdict>([
  'LIKELY_VALID',
  'NEEDS_REVIEW',
  'FLAGGED_SUSPICIOUS',
]);

const TEST_SPAM_PATTERN =
  /\b(test|testing|asdf|qwerty|fake|lol|lmao|dummy|prank|spam|blah|xyz|abc)\b|1234+|(.)\2{4,}/i;
const SELFIE_PRIVACY_PATTERN =
  /\b(selfie|my face|portrait|headshot|group photo|family photo|id card|aadhaar|number plate)\b/i;

function clampConfidence(raw: unknown, fallback = 0.5): number {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num)) return fallback;
  // Normalize 0-100 integer scores from LLM into the canonical 0.0-1.0 repo scale
  const normalized = num > 1 ? num / 100 : num;
  return Number(Math.max(0, Math.min(1, normalized)).toFixed(2));
}

function normalizeVerdict(raw: unknown, fallback: AiVerdict): AiVerdict {
  if (typeof raw === 'string' && VALID_VERDICTS.has(raw as AiVerdict)) {
    return raw as AiVerdict;
  }
  return fallback;
}

function sanitizeFlags(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim().slice(0, 120))
    .filter(Boolean)
    .slice(0, 4);
}

function parseImageDataUrl(rawUrl: string): ParsedImageData | null {
  const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([\s\S]+)$/i.exec(
    rawUrl.trim()
  );
  if (!match) return null;
  const rawMime = (match[1] ?? 'image/jpeg').toLowerCase();
  const mimeType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
  const base64 = (match[2] ?? '').replace(/\s+/g, '');
  if (!base64 || !/^[A-Za-z0-9+/=]+$/.test(base64)) return null;

  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  const approxBytes = Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
  return { mimeType, base64, approxBytes };
}

function runHeuristicScreening(params: {
  parsedImage: ParsedImageData | null;
  title: string;
  category: string;
  description: string;
  locality: string;
  fallbackNote?: string;
}): AiScreeningResult {
  const { parsedImage, title, category, description, locality, fallbackNote } =
    params;

  const combinedText = `${title} ${description} ${locality}`.trim();
  const flags: string[] = [];
  let suspiciousScore = 0;

  if (!parsedImage) {
    flags.push('Missing or unreadable image payload');
    suspiciousScore += 3;
  } else if (parsedImage.approxBytes < 4 * 1024) {
    flags.push('Image appears unusually small or low detail (<4 KB)');
    suspiciousScore += 2;
  }

  if (SELFIE_PRIVACY_PATTERN.test(combinedText)) {
    flags.push('Possible selfie, face, or personal ID referenced');
    suspiciousScore += 3;
  }

  if (TEST_SPAM_PATTERN.test(combinedText)) {
    flags.push('Test, dummy, or spam-like phrasing detected');
    suspiciousScore += 3;
  }

  if (title.trim().length < 8) {
    flags.push('Issue title lacks specific detail');
    suspiciousScore += 1;
  }

  const wordCount = description
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  if (description.trim().length < 20 || wordCount < 4) {
    flags.push('Description is very short or lacks landmark context');
    suspiciousScore += 1;
  }

  if (
    category &&
    !REPORT_CATEGORIES.includes(category as (typeof REPORT_CATEGORIES)[number])
  ) {
    flags.push('Unrecognized civic category selected');
    suspiciousScore += 1;
  }

  const cappedFlags = flags.slice(0, 4);
  const noteSuffix = fallbackNote ? ` (${fallbackNote})` : '';

  if (suspiciousScore >= 3) {
    const confidence = suspiciousScore >= 5 ? 0.28 : 0.38;
    return {
      verdict: 'FLAGGED_SUSPICIOUS',
      confidence,
      flags: cappedFlags,
      summary: `Offline heuristic pre-check flagged potential spam, test content, or privacy-sensitive material. Human moderator inspection required${noteSuffix}.`,
      mode: 'FALLBACK_HEURISTIC',
    };
  }

  if (cappedFlags.length > 0) {
    return {
      verdict: 'NEEDS_REVIEW',
      confidence: 0.58,
      flags: cappedFlags,
      summary: `Offline heuristic pre-check noted quality or detail warnings. Queued for careful human moderator verification${noteSuffix}.`,
      mode: 'FALLBACK_HEURISTIC',
    };
  }

  // Deterministic confidence between 0.76 and 0.84 based on detail richness
  const detailBonus =
    (description.trim().length >= 50 ? 0.04 : 0) +
    (locality.trim().length >= 6 ? 0.02 : 0) +
    (parsedImage && parsedImage.approxBytes >= 24 * 1024 ? 0.02 : 0);

  return {
    verdict: 'LIKELY_VALID',
    confidence: Number(Math.min(0.84, 0.76 + detailBonus).toFixed(2)),
    flags: [],
    summary: `Offline heuristic pre-check passed; queued for mandatory human moderator verification${noteSuffix}.`,
    mode: 'FALLBACK_HEURISTIC',
  };
}

async function callGeminiVision(params: {
  apiKey: string;
  parsedImage: ParsedImageData;
  title: string;
  category: string;
  description: string;
  locality: string;
}): Promise<AiScreeningResult> {
  const { apiKey, parsedImage, title, category, description, locality } = params;

  const prompt = [
    'You are an advisory pre-screening assistant for CivicLens, a privacy-first Indian civic infrastructure reporting platform.',
    'You NEVER approve, publish, or reject reports — a human moderator always makes the final decision.',
    'Assess whether the submitted image plausibly depicts a real public civic/infrastructure issue matching the metadata below.',
    'Flag if the image is blurry, irrelevant, a selfie/contains identifiable human faces, shows license plates/personal IDs, looks like spam/test content, or appears potentially manipulated/AI-generated.',
    '',
    `Category: ${category || 'Unspecified'}`,
    `Title: ${title || 'Unspecified'}`,
    `Locality: ${locality || 'Unspecified'}`,
    `Description: ${description || 'Unspecified'}`,
    '',
    'Respond with JSON only using this exact schema:',
    '{',
    '  "verdict": "LIKELY_VALID" | "NEEDS_REVIEW" | "FLAGGED_SUSPICIOUS",',
    '  "confidence": number between 0.0 and 1.0,',
    '  "flags": array of 0 to 4 concise moderator warning strings,',
    '  "summary": "1-2 neutral moderator-facing sentences explaining your advisory assessment."',
    '}',
  ].join('\n');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  try {
    const response = await fetch(
      `${GEMINI_ENDPOINT}?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                {
                  inline_data: {
                    mime_type: parsedImage.mimeType,
                    data: parsedImage.base64,
                  },
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: 'application/json',
          },
        }),
      }
    );

    if (!response.ok) {
      throw new Error(`Gemini API returned status ${response.status}`);
    }

    const data = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const rawText =
      data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? '';
    if (!rawText) {
      throw new Error('Gemini API returned empty candidate content');
    }

    const cleanedJson = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/, '');
    const parsed = JSON.parse(cleanedJson) as {
      verdict?: unknown;
      confidence?: unknown;
      flags?: unknown;
      summary?: unknown;
    };

    const verdict = normalizeVerdict(parsed.verdict, 'NEEDS_REVIEW');
    const confidence = clampConfidence(parsed.confidence, 0.55);
    const flags = sanitizeFlags(parsed.flags);
    const summary =
      typeof parsed.summary === 'string' && parsed.summary.trim().length > 0
        ? parsed.summary.trim().slice(0, 320)
        : 'Automated visual screening completed; human moderator verification required.';

    return {
      verdict,
      confidence,
      flags,
      summary,
      mode: 'GEMINI_VISION',
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function POST(request: Request) {
  try {
    const contentLengthHeader = request.headers.get('content-length');
    if (contentLengthHeader && Number(contentLengthHeader) > MAX_REQUEST_BYTES) {
      return NextResponse.json<AiScreeningResult>(
        {
          verdict: 'NEEDS_REVIEW',
          confidence: 0.5,
          flags: ['Uploaded payload exceeded pre-screening size limit'],
          summary:
            'Image payload was too large for automated pre-screening; queued safely for human moderator verification.',
          mode: 'FALLBACK_HEURISTIC',
        },
        { status: 200 }
      );
    }

    const rawBody = await request.text();
    if (!rawBody || rawBody.length > MAX_REQUEST_BYTES) {
      return NextResponse.json<AiScreeningResult>(
        runHeuristicScreening({
          parsedImage: null,
          title: '',
          category: '',
          description: '',
          locality: '',
          fallbackNote: 'empty or oversized request body',
        }),
        { status: 200 }
      );
    }

    let payload: ScreenImagePayload;
    try {
      payload = JSON.parse(rawBody) as ScreenImagePayload;
    } catch {
      return NextResponse.json<AiScreeningResult>(
        runHeuristicScreening({
          parsedImage: null,
          title: '',
          category: '',
          description: '',
          locality: '',
          fallbackNote: 'malformed JSON input',
        }),
        { status: 200 }
      );
    }

    const imageDataUrl =
      typeof payload.imageDataUrl === 'string' ? payload.imageDataUrl : '';
    const title =
      typeof payload.title === 'string' ? payload.title.slice(0, 160) : '';
    const category =
      typeof payload.category === 'string' ? payload.category.slice(0, 80) : '';
    const description =
      typeof payload.description === 'string'
        ? payload.description.slice(0, 1000)
        : '';
    const locality =
      typeof payload.locality === 'string'
        ? payload.locality.slice(0, 200)
        : '';

    const parsedImage = parseImageDataUrl(imageDataUrl);
    const apiKey = process.env.GEMINI_API_KEY?.trim() ?? '';

    if (apiKey && parsedImage) {
      try {
        const result = await callGeminiVision({
          apiKey,
          parsedImage,
          title,
          category,
          description,
          locality,
        });
        return NextResponse.json<AiScreeningResult>(result, { status: 200 });
      } catch (err) {
        const reason =
          err instanceof Error && err.name === 'AbortError'
            ? 'Gemini Vision timed out'
            : 'Gemini Vision unavailable';
        return NextResponse.json<AiScreeningResult>(
          runHeuristicScreening({
            parsedImage,
            title,
            category,
            description,
            locality,
            fallbackNote: reason,
          }),
          { status: 200 }
        );
      }
    }

    return NextResponse.json<AiScreeningResult>(
      runHeuristicScreening({
        parsedImage,
        title,
        category,
        description,
        locality,
      }),
      { status: 200 }
    );
  } catch {
    return NextResponse.json<AiScreeningResult>(
      {
        verdict: 'NEEDS_REVIEW',
        confidence: 0.5,
        flags: ['Pre-screening service unavailable'],
        summary:
          'Automated pre-screening encountered an unexpected error. Queued safely for human moderator verification.',
        mode: 'FALLBACK_HEURISTIC',
      },
      { status: 200 }
    );
  }
}
