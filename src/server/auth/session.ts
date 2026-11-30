import "server-only";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { env } from "@/env";
import { db } from "@/server/db/client";
import { session as sessionTable, user as userTable } from "@/server/db/schema";
import { isStaffRole, type Role } from "@/lib/rbac/permissions";
import { kv } from "@/server/security/store";
import { logSecurityEvent } from "@/server/security/events";
import { auth } from "./auth";

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: "active" | "suspended";
  twoFactorEnabled: boolean;
  mustChangePassword: boolean;
  clubVerified: boolean;
  sessionId: string;
  sessionCreatedAt: Date;
};

const STAFF_IDLE_MS = 30 * 60 * 1000;
const STAFF_ABSOLUTE_MS = 8 * 60 * 60 * 1000;

/**
 * The signed-in user, read fresh from the DB on every request (so role changes and suspensions apply at once).
 * Cached per request.
 */
export const getSession = cache(async (): Promise<SessionUser | null> => {
  const s = await auth.api.getSession({ headers: await headers() });
  if (!s) return null;
  const [u] = await db.select().from(userTable).where(eq(userTable.id, s.user.id)).limit(1);
  if (!u) return null;
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    status: u.status,
    twoFactorEnabled: u.twoFactorEnabled,
    mustChangePassword: u.mustChangePassword,
    clubVerified: u.clubVerified,
    sessionId: s.session.id,
    sessionCreatedAt: new Date(s.session.createdAt),
  };
});

/** Signed-in, active, non-staff-only pages. Staff use the admin area. */
export async function requireUser(nextPath = "/dashboard"): Promise<SessionUser> {
  const u = await getSession();
  if (!u) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  if (u.status !== "active") redirect("/login?suspended=1");
  if (isStaffRole(u.role)) redirect("/admin");
  return u;
}

async function endSession(sessionId: string) {
  await db.delete(sessionTable).where(eq(sessionTable.id, sessionId));
  await kv.del(`staff:last:${sessionId}`);
}

/**
 * Staff area guard (SECURITY.md S4–S6, S10). Non-staff get the normal 404. Staff without 2FA or with a
 * temporary password are sent to finish setup. Enforces 30-min idle and 8-h absolute session limits.
 */
export async function requireStaff(opts: { superOnly?: boolean; path?: string } = {}): Promise<SessionUser> {
  const u = await getSession();
  if (!u || !isStaffRole(u.role) || u.status !== "active" || (opts.superOnly && u.role !== "super_admin")) {
    if (u) await logSecurityEvent("forbidden_access", { path: opts.path ?? "/admin", meta: { role: u.role } });
    notFound();
  }
  const now = Date.now();
  const lastKey = `staff:last:${u.sessionId}`;
  const last = Number((await kv.get(lastKey)) ?? 0);
  if (now - u.sessionCreatedAt.getTime() > STAFF_ABSOLUTE_MS || (last && now - last > STAFF_IDLE_MS)) {
    await endSession(u.sessionId);
    notFound();
  }
  await kv.set(lastKey, String(now), STAFF_ABSOLUTE_MS / 1000);
  if (!u.twoFactorEnabled || u.mustChangePassword) redirect(`/s/${env.STAFF_GATE_KEY}/2fa`);
  return u;
}
