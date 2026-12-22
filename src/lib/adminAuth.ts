import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { NextResponse } from 'next/server';

export const ADMIN_COOKIE_NAME = 'civiclens_admin_session';
export const ADMIN_SESSION_MAX_AGE_SECONDS = 14400; // 4 hours

const LOCAL_DEV_FALLBACK_PIN = '2047';
const LOCAL_DEV_FALLBACK_SECRET = 'civiclens-local-safe-mode-session-secret-v1';

/**
 * Enforces fail-closed credential checks on deployed production hosts (Vercel)
 * or production builds connected to Supabase service_role, while keeping local
 * offline exhibition demos usable without cloud credentials.
 */
function isStrictProductionAuth(): boolean {
  if (process.env.VERCEL === '1') return true;
  return (
    process.env.NODE_ENV === 'production' &&
    process.env.ALLOW_DEMO_ADMIN_PIN !== 'true' &&
    Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim())
  );
}

function getExpectedAdminPin(): string | null {
  const configured =
    process.env.ADMIN_PIN?.trim() || process.env.ADMIN_PASSCODE?.trim();
  if (configured && configured.length > 0) {
    return configured;
  }
  if (isStrictProductionAuth()) {
    return null;
  }
  return LOCAL_DEV_FALLBACK_PIN;
}

function getSessionSecret(): string | null {
  const configured = process.env.ADMIN_SESSION_SECRET?.trim();
  if (configured && configured.length > 0) {
    return configured;
  }
  if (isStrictProductionAuth()) {
    return null;
  }
  return LOCAL_DEV_FALLBACK_SECRET;
}

export function isAdminAuthConfigured(): boolean {
  return getExpectedAdminPin() !== null && getSessionSecret() !== null;
}

function sha256Buffer(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}

function signPayload(payload: string): string | null {
  const secret = getSessionSecret();
  if (!secret) return null;
  return createHmac('sha256', secret).update(payload, 'utf8').digest('hex');
}

/**
 * Compares candidate PIN against the server-only expected PIN using SHA-256
 * digests and crypto.timingSafeEqual so length and content never leak via timing.
 */
export function verifyAdminPin(candidate: string): boolean {
  const expectedPin = getExpectedAdminPin();
  if (!expectedPin) return false;
  if (typeof candidate !== 'string' || candidate.length === 0 || candidate.length > 128) {
    return false;
  }
  const actualDigest = sha256Buffer(candidate);
  const expectedDigest = sha256Buffer(expectedPin);
  return timingSafeEqual(actualDigest, expectedDigest);
}

export function createAdminSessionToken(): string | null {
  const exp = Math.floor(Date.now() / 1000) + ADMIN_SESSION_MAX_AGE_SECONDS;
  const nonce = randomBytes(16).toString('hex');
  const payload = `${exp}.${nonce}`;
  const signature = signPayload(payload);
  if (!signature) return null;
  return `${payload}.${signature}`;
}

export function verifyAdminSessionToken(token: string | null | undefined): boolean {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;

  const [expRaw, nonce, sigHex] = parts;
  if (!expRaw || !nonce || !sigHex) return false;
  if (!/^\d+$/.test(expRaw) || !/^[a-f0-9]{32}$/.test(nonce) || !/^[a-f0-9]{64}$/.test(sigHex)) {
    return false;
  }

  const exp = Number(expRaw);
  const nowSec = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(exp) || exp <= nowSec) {
    return false;
  }

  const expectedSigHex = signPayload(`${expRaw}.${nonce}`);
  if (!expectedSigHex) return false;
  const actualBuf = Buffer.from(sigHex, 'hex');
  const expectedBuf = Buffer.from(expectedSigHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return timingSafeEqual(actualBuf, expectedBuf);
}

function readCookieFromHeader(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const eqIdx = pair.indexOf('=');
    if (eqIdx === -1) continue;
    const key = pair.slice(0, eqIdx).trim();
    if (key === name) {
      const rawVal = pair.slice(eqIdx + 1).trim();
      try {
        return decodeURIComponent(rawVal);
      } catch {
        return null;
      }
    }
  }
  return null;
}

export function verifyAdminSessionFromRequest(request: Request): boolean {
  const token = readCookieFromHeader(
    request.headers.get('cookie'),
    ADMIN_COOKIE_NAME
  );
  return verifyAdminSessionToken(token);
}

export function attachAdminSessionCookie(response: NextResponse): boolean {
  const token = createAdminSessionToken();
  if (!token) return false;
  response.cookies.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: ADMIN_SESSION_MAX_AGE_SECONDS,
  });
  return true;
}

export function clearAdminSessionCookie(response: NextResponse): void {
  response.cookies.set(ADMIN_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
}

export function createServerSupabaseAdmin(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? '';
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? '';
  if (!url || !serviceKey) return null;
  try {
    const parsed = new URL(url);
    if (
      parsed.protocol !== 'https:' &&
      !(
        parsed.protocol === 'http:' &&
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
      )
    ) {
      return null;
    }
  } catch {
    return null;
  }

  return createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export function extractStoragePathFromUrl(
  imageUrl: string | null,
  bucket = 'civic-evidence'
): string | null {
  if (!imageUrl || imageUrl.startsWith('data:')) return null;
  const marker = `/object/public/${bucket}/`;
  const idx = imageUrl.indexOf(marker);
  if (idx === -1) return null;
  const rawPath = imageUrl.slice(idx + marker.length).split('?')[0];
  if (!rawPath) return null;
  let decoded: string;
  try {
    decoded = decodeURIComponent(rawPath);
  } catch {
    return null;
  }
  // Reject path traversal attempts
  if (decoded.includes('..') || decoded.startsWith('/')) return null;
  return decoded;
}
