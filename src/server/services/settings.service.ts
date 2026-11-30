import "server-only";
import { cache } from "react";
import { like } from "drizzle-orm";
import { db } from "@/server/db/client";
import { systemSettings } from "@/server/db/schema";
import { DEFAULT_POLICY, type Policy } from "@/lib/policy/config";

// JSON has no Infinity, so "no limit" is stored as null.
const revive = (v: unknown): unknown =>
  v === null ? Infinity : Array.isArray(v) ? v.map(revive) : typeof v === "object" ? Object.fromEntries(Object.entries(v as object).map(([k, x]) => [k, revive(x)])) : v;

const KEYS: Record<string, keyof Policy> = {
  "policy.leadTimes": "leadTimes",
  "policy.horizonDays": "horizonDays",
  "policy.quotas": "quotas",
  "policy.rescheduleCutoffs": "rescheduleCutoffs",
  "policy.revokeCutoffMinutes": "revokeCutoffMin",
  "policy.roleRoomTypes": "roleRoomTypes",
  "policy.recurringWeeks": "recurringWeeks",
};

/** Defaults merged with super-admin overrides from system_settings. Cached per request. */
export const getPolicy = cache(async (): Promise<Policy> => {
  const rows = await db.select().from(systemSettings).where(like(systemSettings.key, "policy.%"));
  const policy: Policy = { ...DEFAULT_POLICY };
  for (const r of rows) {
    const field = KEYS[r.key];
    if (field) (policy as Record<string, unknown>)[field] = revive(r.value);
  }
  return policy;
});
