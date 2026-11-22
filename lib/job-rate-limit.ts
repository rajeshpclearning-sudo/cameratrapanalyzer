/**
 * Soft in-memory rate limit for analysis jobs (small team / single region).
 * Resets when the serverless instance recycles — still useful against bursts.
 */

const WINDOW_MS = 60 * 60 * 1000; // 1 hour
const MAX_JOBS_PER_WINDOW = 20;

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return `ip:${first}`;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return `ip:${realIp}`;
  return "ip:unknown";
}

export function checkJobRateLimit(
  request: Request,
): { ok: true } | { ok: false; retryAfterSec: number } {
  const key = clientKey(request);
  const now = Date.now();
  let bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + WINDOW_MS };
    buckets.set(key, bucket);
  }
  if (bucket.count >= MAX_JOBS_PER_WINDOW) {
    return {
      ok: false,
      retryAfterSec: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    };
  }
  bucket.count += 1;
  return { ok: true };
}

export const JOB_RATE_LIMIT = {
  maxJobs: MAX_JOBS_PER_WINDOW,
  windowHours: 1,
};
