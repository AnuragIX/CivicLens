import { NextResponse } from 'next/server';
import {
  attachAdminSessionCookie,
  clearAdminSessionCookie,
  isAdminAuthConfigured,
  verifyAdminPin,
  verifyAdminSessionFromRequest,
} from '@/lib/adminAuth';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';

export const runtime = 'nodejs';

const MAX_PIN_ATTEMPTS = 8;
const PIN_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };

export async function GET(request: Request) {
  const authenticated = verifyAdminSessionFromRequest(request);
  return NextResponse.json(
    { authenticated },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}

export async function POST(request: Request) {
  try {
    if (!isAdminAuthConfigured()) {
      return NextResponse.json(
        { error: 'Admin credentials not configured on server' },
        { status: 503, headers: NO_STORE_HEADERS }
      );
    }

    const ip = getClientIp(request);
    const limit = checkRateLimit(
      `admin-auth:${ip}`,
      MAX_PIN_ATTEMPTS,
      PIN_WINDOW_MS
    );

    if (!limit.allowed) {
      return NextResponse.json(
        {
          error: 'Too many failed attempts. Please wait before trying again.',
        },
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
    if (!rawBody || rawBody.length > 1024) {
      return NextResponse.json(
        { error: 'Invalid moderator PIN' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    let parsed: { pin?: unknown };
    try {
      parsed = JSON.parse(rawBody) as { pin?: unknown };
    } catch {
      return NextResponse.json(
        { error: 'Invalid moderator PIN' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const candidatePin =
      typeof parsed.pin === 'string' ? parsed.pin.trim() : '';

    if (!verifyAdminPin(candidatePin)) {
      return NextResponse.json(
        { error: 'Invalid moderator PIN' },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    const response = NextResponse.json(
      { authenticated: true },
      { status: 200, headers: NO_STORE_HEADERS }
    );
    if (!attachAdminSessionCookie(response)) {
      return NextResponse.json(
        { error: 'Admin credentials not configured on server' },
        { status: 503, headers: NO_STORE_HEADERS }
      );
    }
    return response;
  } catch {
    return NextResponse.json(
      { error: 'Authentication service unavailable' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function DELETE() {
  const response = NextResponse.json(
    { authenticated: false },
    { status: 200, headers: NO_STORE_HEADERS }
  );
  clearAdminSessionCookie(response);
  return response;
}
