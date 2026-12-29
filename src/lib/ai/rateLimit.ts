/**
 * In-memory, per-IP rate limiter.
 *
 * Generation costs real money per call, so a single client must not be able to
 * loop the endpoint. A fixed-window counter is enough here: this is a single
 * process study project, and the goal is to stop accidental hammering rather
 * than to defend against a distributed attack.
 *
 * Limitation worth stating: the counter lives in memory, so it resets on
 * redeploy and is not shared between instances. A production deployment would
 * move this to Redis or a database table.
 */

export interface RateLimitResult {
  allowed: boolean;
  /** Requests still available in the current window. */
  remaining: number;
  /** Epoch milliseconds when the window resets. */
  resetAt: number;
}

interface Window {
  count: number;
  resetAt: number;
}

const windows = new Map<string, Window>();

/** Keep the map from growing without bound on a long-lived process. */
const MAX_TRACKED_CLIENTS = 5_000;

function pruneIfNeeded(now: number): void {
  if (windows.size <= MAX_TRACKED_CLIENTS) return;

  for (const [key, window] of windows) {
    if (window.resetAt <= now) windows.delete(key);
  }
}

/**
 * Consume one unit for `identifier`.
 *
 * `limit` calls are allowed per `windowMs`; the counter resets once the window
 * expires.
 */
export function checkRateLimit(
  identifier: string,
  limit: number,
  windowMs: number,
  now: number = Date.now(),
): RateLimitResult {
  pruneIfNeeded(now);

  const existing = windows.get(identifier);

  if (!existing || existing.resetAt <= now) {
    const resetAt = now + windowMs;
    windows.set(identifier, { count: 1, resetAt });

    return { allowed: true, remaining: limit - 1, resetAt };
  }

  if (existing.count >= limit) {
    return { allowed: false, remaining: 0, resetAt: existing.resetAt };
  }

  existing.count += 1;

  return {
    allowed: true,
    remaining: limit - existing.count,
    resetAt: existing.resetAt,
  };
}

/** Test helper: forget every tracked client. */
export function resetRateLimits(): void {
  windows.clear();
}

/** Generation limits: 10 requests per 10 minutes per client. */
export const GENERATE_LIMIT = 10;
export const GENERATE_WINDOW_MS = 10 * 60 * 1000;

/**
 * Best-effort client identity.
 *
 * Behind a proxy the first `x-forwarded-for` entry is the real client. The
 * header is spoofable, which is acceptable for an abuse guard but would not be
 * acceptable for authorization.
 */
export function clientIdentifier(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");

  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }

  return headers.get("x-real-ip") ?? "unknown";
}
