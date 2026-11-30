"use server";

import { getSession } from "@/server/auth/session";
import { enforceRateLimit } from "@/server/security/rate-limit";
import { quickSearch } from "@/server/services/search.service";

export async function quickSearchAction(q: string) {
  const u = await getSession();
  if (!u || typeof q !== "string" || q.trim().length < 2) return { rooms: [], bookings: [] };
  try {
    await enforceRateLimit("api", u.id);
    return await quickSearch(u, q);
  } catch {
    return { rooms: [], bookings: [] };
  }
}
