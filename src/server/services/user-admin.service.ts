import "server-only";
import { randomUUID } from "node:crypto";
import { and, asc, count, eq, ilike, or, type SQL } from "drizzle-orm";
import { appUrl } from "@/env";
import { db } from "@/server/db/client";
import { account, clubs, session, twoFactor, user } from "@/server/db/schema";
import type { SessionUser } from "@/server/auth/session";
import { assertCan } from "@/server/auth/authorize";
import { hashPassword } from "@/server/auth/password";
import { audit, auditStandalone } from "@/server/audit/audit";
import { randomToken } from "@/server/crypto/tokens";
import { decryptField, piiAad } from "@/server/crypto/field-encryption";
import { NotFoundError, ValidationError } from "@/server/errors";
import { isLocked, unlock } from "@/server/security/lockout";
import { sendEmail } from "@/server/notify/email";
import { adminInviteEmail } from "@/emails/templates";
import type { Role } from "@/lib/rbac/permissions";

type Meta = { ip: string };
const actorOf = (u: SessionUser) => ({ id: u.id, role: u.role });
const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

export async function searchUsers(actor: SessionUser, f: { q?: string; role?: Role; status?: "active" | "suspended"; verified?: boolean }) {
  assertCan(actor, "user.manage");
  const where: SQL[] = [];
  if (f.q) where.push(or(ilike(user.name, `%${escapeLike(f.q)}%`), ilike(user.email, `%${escapeLike(f.q)}%`))!);
  if (f.role) where.push(eq(user.role, f.role));
  if (f.status) where.push(eq(user.status, f.status));
  if (f.verified !== undefined) where.push(eq(user.clubVerified, f.verified));
  return db
    .select({ id: user.id, name: user.name, email: user.email, role: user.role, status: user.status, clubVerified: user.clubVerified, twoFactorEnabled: user.twoFactorEnabled, lastLoginAt: user.lastLoginAt, clubName: clubs.name })
    .from(user)
    .leftJoin(clubs, eq(clubs.id, user.clubId))
    .where(where.length ? and(...where) : undefined)
    .orderBy(asc(user.name))
    .limit(200);
}

/** One user with decrypted PII; each view is audited as user.pii_view (SECURITY.md S2). */
export async function getUserDetail(actor: SessionUser, id: string, meta: Meta) {
  assertCan(actor, "user.manage");
  const [u] = await db.select().from(user).where(eq(user.id, id)).limit(1);
  if (!u) throw new NotFoundError();
  const [club] = u.clubId ? await db.select({ name: clubs.name }).from(clubs).where(eq(clubs.id, u.clubId)).limit(1) : [];
  const dec = (v: string | null, col: "uni_id_enc" | "phone_enc") => {
    if (!v) return null;
    try {
      return decryptField(v, piiAad(col, u.id));
    } catch {
      return null;
    }
  };
  const [sessions] = await db.select({ n: count() }).from(session).where(eq(session.userId, id));
  await auditStandalone(actorOf(actor), "user.pii_view", { targetType: "user", targetId: id, data: { context: "user_detail" }, ip: meta.ip });
  return {
    ...u,
    clubName: club?.name ?? null,
    universityId: dec(u.uniIdEnc, "uni_id_enc"),
    phone: dec(u.phoneEnc, "phone_enc"),
    activeSessions: sessions?.n ?? 0,
    locked: await isLocked(u.email).catch(() => false),
  };
}

async function superAdminCount() {
  const [r] = await db.select({ n: count() }).from(user).where(and(eq(user.role, "super_admin"), eq(user.status, "active")));
  return r?.n ?? 0;
}

/** Role/status change. Not on yourself, never removes the last active super admin, and signs the user out everywhere. */
export async function updateUser(actor: SessionUser, id: string, change: { role?: Role; status?: "active" | "suspended" }, meta: Meta) {
  assertCan(actor, "user.manage");
  if (id === actor.id) throw new ValidationError({ form: ["You cannot change your own role or status"] }, "You cannot change your own role or status.");
  const [u] = await db.select({ role: user.role, status: user.status }).from(user).where(eq(user.id, id)).limit(1);
  if (!u) throw new NotFoundError();
  const losingSuper = u.role === "super_admin" && ((change.role && change.role !== "super_admin") || change.status === "suspended");
  if (losingSuper && (await superAdminCount()) <= 1) throw new ValidationError({ form: ["The last super admin cannot be removed"] }, "The last super admin cannot be removed.");
  await db.transaction(async (tx) => {
    await tx.update(user).set(change).where(eq(user.id, id));
    await tx.delete(session).where(eq(session.userId, id)); // role/status take effect immediately
    await audit(tx, actorOf(actor), change.role && change.role !== u.role ? "user.role_change" : "user.status_change", {
      targetType: "user",
      targetId: id,
      data: { before: u, after: { role: change.role ?? u.role, status: change.status ?? u.status } },
      ip: meta.ip,
    });
  });
}

export async function resetTwoFactor(actor: SessionUser, id: string, meta: Meta) {
  assertCan(actor, "user.manage");
  await db.transaction(async (tx) => {
    const [u] = await tx.update(user).set({ twoFactorEnabled: false }).where(eq(user.id, id)).returning({ id: user.id });
    if (!u) throw new NotFoundError();
    await tx.delete(twoFactor).where(eq(twoFactor.userId, id));
    await tx.delete(session).where(eq(session.userId, id));
    await audit(tx, actorOf(actor), "user.2fa_reset", { targetType: "user", targetId: id, ip: meta.ip });
  });
}

export async function unlockUser(actor: SessionUser, id: string, meta: Meta) {
  assertCan(actor, "user.manage");
  const [u] = await db.select({ email: user.email }).from(user).where(eq(user.id, id)).limit(1);
  if (!u) throw new NotFoundError();
  await unlock(u.email);
  await auditStandalone(actorOf(actor), "user.unlock", { targetType: "user", targetId: id, ip: meta.ip });
}

/** New admin with a temporary password (emailed); must change it and enrol 2FA at first sign-in. */
export async function createAdmin(actor: SessionUser, input: { name: string; email: string; department: string }, meta: Meta) {
  assertCan(actor, "user.manage");
  const [exists] = await db.select({ id: user.id }).from(user).where(eq(user.email, input.email)).limit(1);
  if (exists) throw new ValidationError({ email: ["An account with this email exists"] }, "An account with this email exists.");
  const temp = `${randomToken(12)}`;
  const id = randomUUID();
  const hash = await hashPassword(temp);
  await db.transaction(async (tx) => {
    await tx.insert(user).values({ id, name: input.name, email: input.email, department: input.department, emailVerified: true, role: "admin", mustChangePassword: true });
    await tx.insert(account).values({ id: randomUUID(), accountId: id, providerId: "credential", userId: id, password: hash });
    await audit(tx, actorOf(actor), "user.create_admin", { targetType: "user", targetId: id, ip: meta.ip });
  });
  const sent = await sendEmail(input.email, adminInviteEmail(appUrl, temp), "P0").catch(() => false);
  // Shown once to the super admin as a fallback when email is not configured yet.
  return { id, tempPassword: sent ? null : temp };
}
