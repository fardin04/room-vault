import "server-only";
import { Ratelimit } from "@upstash/ratelimit";
import { RateLimitError } from "@/server/errors";
import { kv, redis } from "./store";
import { logSecurityEvent } from "./events";

// Limits from SECURITY.md S7. Upstash sliding window; fixed window on the local dev fallback.
export const LIMITS = {
  loginIp: { max: 5, windowSec: 60 },
  loginEmail: { max: 10, windowSec: 15 * 60 },
  gateIp: { max: 3, windowSec: 60 },
  registerIp: { max: 3, windowSec: 60 * 60 },
  otpSendEmail: { max: 3, windowSec: 10 * 60 },
  otpVerifyEmail: { max: 5, windowSec: 10 * 60 },
  bookingCreate: { max: 10, windowSec: 60 },
  availability: { max: 60, windowSec: 60 },
  adminDecision: { max: 60, windowSec: 60 },
  api: { max: 120, windowSec: 60 },
  aiAdvisor: { max: 6, windowSec: 60 },
} as const;
export type LimitName = keyof typeof LIMITS;

const limiters = new Map<LimitName, Ratelimit>();
function limiter(name: LimitName) {
  if (!redis) return null;
  let l = limiters.get(name);
  if (!l) {
    const { max, windowSec } = LIMITS[name];
    l = new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(max, `${windowSec} s`), prefix: `rl:${name}` });
    limiters.set(name, l);
  }
  return l;
}

/** Throws RateLimitError (429 + Retry-After) and records a rate_limited event when over the limit. */
export async function enforceRateLimit(name: LimitName, key: string, ctx: { ip?: string; path?: string } = {}) {
  const l = limiter(name);
  let ok: boolean;
  let retryAfter: number;
  if (l) {
    const r = await l.limit(key);
    ok = r.success;
    retryAfter = Math.max(1, Math.ceil((r.reset - Date.now()) / 1000));
  } else {
    const { max, windowSec } = LIMITS[name];
    const k = `rl:${name}:${key}`;
    ok = (await kv.incr(k, windowSec)) <= max;
    retryAfter = Math.max(1, await kv.ttl(k));
  }
  if (!ok) {
    await logSecurityEvent("rate_limited", { ip: ctx.ip, path: ctx.path, meta: { limit: name } });
    throw new RateLimitError(retryAfter);
  }
}
