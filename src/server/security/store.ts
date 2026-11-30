import "server-only";
import { Redis } from "@upstash/redis";
import { env } from "@/env";

// Upstash Redis for rate limits, lockout, the staff idle timer and the email counter.
// shortcut: in-memory fallback when Upstash is not configured, so local dev works without it;
// it is per-process and resets on restart. A production deploy on Vercel refuses to run without Upstash.
export const redis =
  env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN
    ? new Redis({ url: env.UPSTASH_REDIS_REST_URL, token: env.UPSTASH_REDIS_REST_TOKEN })
    : null;

export function assertProductionStore() {
  if (!redis && process.env.VERCEL_ENV === "production") {
    throw new Error("UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN are required in production");
  }
}

const mem = new Map<string, { v: string; exp: number }>();
function live(k: string) {
  const e = mem.get(k);
  if (e && e.exp < Date.now()) {
    mem.delete(k);
    return undefined;
  }
  return e;
}

export const kv = {
  async get(key: string): Promise<string | null> {
    assertProductionStore();
    if (redis) {
      const v = await redis.get<string | number>(key);
      return v === null || v === undefined ? null : String(v);
    }
    return live(key)?.v ?? null;
  },
  async set(key: string, value: string, ttlSeconds: number) {
    assertProductionStore();
    if (redis) {
      await redis.set(key, value, { ex: ttlSeconds });
      return;
    }
    mem.set(key, { v: value, exp: Date.now() + ttlSeconds * 1000 });
  },
  /** Increment; the TTL is set on the first increment. Returns the new value. */
  async incr(key: string, ttlSeconds: number): Promise<number> {
    assertProductionStore();
    if (redis) {
      const n = await redis.incr(key);
      if (n === 1) await redis.expire(key, ttlSeconds);
      return n;
    }
    const e = live(key);
    const n = (e ? Number(e.v) : 0) + 1;
    mem.set(key, { v: String(n), exp: e?.exp ?? Date.now() + ttlSeconds * 1000 });
    return n;
  },
  async ttl(key: string): Promise<number> {
    if (redis) return Math.max(0, await redis.ttl(key));
    const e = live(key);
    return e ? Math.ceil((e.exp - Date.now()) / 1000) : 0;
  },
  async del(key: string) {
    if (redis) {
      await redis.del(key);
      return;
    }
    mem.delete(key);
  },
};
