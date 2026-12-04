import type { NextRequest } from "next/server";
import { clientIp, HttpError } from "@/lib/http";

/**
 * In-memory fixed-window limiter for the no-database endpoints. It is per server instance,
 * so it's a speed bump against abuse rather than a hard cap.
 */
const buckets = new Map<string, { count: number; resetAt: number }>();

export function memHit(key: string, limit: number, windowMs: number, now = Date.now()) {
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    if (buckets.size > 5000) for (const [k, v] of Array.from(buckets)) if (v.resetAt <= now) buckets.delete(k);
    return { ok: true, remaining: limit - 1 };
  }
  b.count += 1;
  return { ok: b.count <= limit, remaining: Math.max(0, limit - b.count) };
}

export function guestLimit(req: NextRequest, name: string, limit: number, windowMs: number, message = "Too many requests. Wait a few minutes and try again.") {
  if (!memHit(`${name}:${clientIp(req)}`, limit, windowMs).ok) throw new HttpError(429, message);
}
