const MAX_BUCKETS = 2000;

interface RateLimitBucket {
  timestamps: number[];
}

declare global {
  var __civiclensRateLimits: Map<string, RateLimitBucket> | undefined;
}

function getStore(): Map<string, RateLimitBucket> {
  if (!globalThis.__civiclensRateLimits) {
    globalThis.__civiclensRateLimits = new Map();
  }
  return globalThis.__civiclensRateLimits;
}

export function getClientIp(request: Request): string {
  const vercelForwarded = request.headers.get('x-vercel-forwarded-for');
  if (vercelForwarded) {
    const firstHop = vercelForwarded.split(',')[0]?.trim();
    if (firstHop && firstHop.length <= 64) {
      return firstHop;
    }
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp && realIp.length <= 64) {
    return realIp;
  }
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    // Prefer the right-most proxy hop when upstream append-style proxies add it
    const hops = forwarded
      .split(',')
      .map((part) => part.trim())
      .filter((part) => part.length > 0 && part.length <= 64);
    const lastHop = hops[hops.length - 1];
    if (lastHop) {
      return lastHop;
    }
  }
  return 'unknown';
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * In-memory sliding-window per-IP rate limiter with bounded bucket capacity.
 * Note: Resets across serverless cold starts; use Upstash Redis for multi-instance scale.
 */
export function checkRateLimit(
  key: string,
  maxAttempts: number,
  windowMs: number
): RateLimitResult {
  const store = getStore();
  const now = Date.now();
  const cutoff = now - windowMs;

  const existing = store.get(key);
  const recent = existing
    ? existing.timestamps.filter((ts) => ts > cutoff)
    : [];

  if (recent.length >= maxAttempts) {
    const oldest = recent[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - now) / 1000)
    );
    store.set(key, { timestamps: recent });
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  // Bound total buckets to prevent memory exhaustion under spoofed IP floods
  if (!store.has(key) && store.size >= MAX_BUCKETS) {
    for (const [bucketKey, bucket] of store.entries()) {
      const alive = bucket.timestamps.filter((ts) => ts > cutoff);
      if (alive.length === 0) {
        store.delete(bucketKey);
      }
      if (store.size < MAX_BUCKETS) break;
    }
    if (store.size >= MAX_BUCKETS) {
      const firstKey = store.keys().next().value;
      if (firstKey !== undefined) {
        store.delete(firstKey);
      }
    }
  }

  recent.push(now);
  store.set(key, { timestamps: recent });

  return {
    allowed: true,
    remaining: Math.max(0, maxAttempts - recent.length),
    retryAfterSeconds: 0,
  };
}
