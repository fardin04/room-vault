import "server-only";
// Pure audit-chain maths (LOGIC.md §14), kept free of env/DB so it can be unit-tested.
// hash = HMAC-SHA256(key, prev_hash || canonical_json(entry)). seq is not hashed; order is carried by prev_hash.
import { createHmac } from "node:crypto";

export const GENESIS_HASH = "0".repeat(64);

export type ChainEntry = {
  createdAt: string; // ISO string, set by the app and stored exactly
  actorId: string | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  meta: unknown;
};

/** JSON with object keys sorted at every level, so the same data always hashes the same. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value ?? null);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`)
    .join(",")}}`;
}

export function chainHash(key: Buffer, prevHash: string, entry: ChainEntry): string {
  const body = canonicalJson({
    createdAt: entry.createdAt,
    actorId: entry.actorId,
    action: entry.action,
    targetType: entry.targetType,
    targetId: entry.targetId,
    meta: entry.meta ?? {},
  });
  return createHmac("sha256", key).update(prevHash + body).digest("hex");
}

export type StoredEntry = ChainEntry & { seq: number; prevHash: string; hash: string };

/**
 * Walks entries in seq order. `expectedPrev` is the hash of the entry before the first one given
 * (GENESIS_HASH for the very first batch). Returns the first broken seq, or null when intact.
 */
export function verifyEntries(key: Buffer, entries: StoredEntry[], expectedPrev: string): { brokenAtSeq: number | null; lastHash: string } {
  let prev = expectedPrev;
  for (const e of entries) {
    if (e.prevHash !== prev || chainHash(key, e.prevHash, e) !== e.hash) return { brokenAtSeq: e.seq, lastHash: prev };
    prev = e.hash;
  }
  return { brokenAtSeq: null, lastHash: prev };
}
