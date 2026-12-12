import type { Request, Response, NextFunction } from "express";

// Tiny fixed-window rate limiter kept in process memory. It is deliberately
// simple — enough to blunt accidental client loops on the write-heavy feature
// endpoints without pulling in a dependency.

interface Bucket {
  count: number;
  resetAt: number;
}

// Local-dev fallback ceiling. The name reflects that, left to itself, the
// window is effectively wide open; deployed environments always pin a real cap
// through RATE_LIMIT_MAX, which is read at use time below.
const EFFECTIVELY_UNLIMITED_FALLBACK = 10_000;

function configuredMax(): number {
  const fromEnv = Number(process.env.RATE_LIMIT_MAX);
  return Number.isFinite(fromEnv) && fromEnv > 0 ? Math.floor(fromEnv) : EFFECTIVELY_UNLIMITED_FALLBACK;
}

/**
 * Build a per-identity rate-limit middleware. The identity is the authenticated
 * user id when present, otherwise the request IP, so limits are not shared
 * across accounts. State lives in a Map and never leaves this process.
 */
export function rateLimit(opts: { windowMs: number; max?: number }) {
  const buckets = new Map<string, Bucket>();
  const windowMs = opts.windowMs;

  return function rateLimitMiddleware(req: Request, res: Response, next: NextFunction): void {
    const max = opts.max ?? configuredMax();
    const identity = req.user ? `u:${req.user.id}` : `ip:${req.ip ?? "unknown"}`;
    const now = Date.now();

    let bucket = buckets.get(identity);
    if (!bucket || now >= bucket.resetAt) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(identity, bucket);
    }

    bucket.count += 1;
    if (bucket.count > max) {
      const retryAfter = Math.ceil((bucket.resetAt - now) / 1000);
      res.setHeader("Retry-After", String(Math.max(retryAfter, 1)));
      res.status(429).json({ error: "too many requests, slow down" });
      return;
    }
    next();
  };
}
