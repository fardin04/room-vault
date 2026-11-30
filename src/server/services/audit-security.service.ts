import "server-only";
import { and, count, desc, eq, gte, ilike, lt, lte, sql, type SQL } from "drizzle-orm";
import { db } from "@/server/db/client";
import { auditLogs, securityEvents, user } from "@/server/db/schema";
import type { SessionUser } from "@/server/auth/session";
import { assertCan } from "@/server/auth/authorize";
import { auditStandalone } from "@/server/audit/audit";
import { verifyAuditChain } from "@/server/audit/verify";
import { can } from "@/lib/rbac/permissions";

const PAGE = 50;
const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

/** Audit viewer: admins see only their own actions; the super admin sees everything (cursor = seq). */
export async function listAudit(actor: SessionUser, f: { actor?: string; action?: string; cursor?: number }) {
  assertCan(actor, "booking.approve"); // staff only
  const all = can(actor, "audit.read_all");
  const where: SQL[] = [];
  if (!all) where.push(eq(auditLogs.actorId, actor.id));
  if (all && f.actor) where.push(ilike(user.email, `%${escapeLike(f.actor)}%`));
  if (f.action) where.push(ilike(auditLogs.action, `${escapeLike(f.action)}%`));
  if (f.cursor) where.push(lt(auditLogs.seq, f.cursor));
  const rows = await db
    .select({ seq: auditLogs.seq, createdAt: auditLogs.createdAt, action: auditLogs.action, actorRole: auditLogs.actorRole, actorEmail: user.email, targetType: auditLogs.targetType, targetId: auditLogs.targetId, ipHmac: auditLogs.ipHmac, hash: auditLogs.hash })
    .from(auditLogs)
    .leftJoin(user, eq(user.id, auditLogs.actorId))
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(auditLogs.seq))
    .limit(PAGE + 1);
  return { rows: rows.slice(0, PAGE), nextCursor: rows.length > PAGE ? rows[PAGE - 1].seq : null, scope: all ? "all" : "own" };
}

export async function verifyAudit(actor: SessionUser, meta: { ip: string }) {
  assertCan(actor, "audit.read_all");
  const result = await verifyAuditChain();
  await auditStandalone({ id: actor.id, role: actor.role }, "audit.verify", { data: result, ip: meta.ip });
  return result;
}

export const EVENT_TYPES = ["login_failed", "account_locked", "rate_limited", "forbidden_access", "gate_probe", "captcha_failed", "otp_failed", "csrf_blocked", "totp_failed"] as const;

/** Security dashboard: counts per type for the last 24 h vs the 24 h before, a 7-day series, and the latest events. */
export async function securityOverview(actor: SessionUser) {
  assertCan(actor, "security.read");
  const now = new Date();
  const d1 = new Date(now.getTime() - 86400000);
  const d2 = new Date(now.getTime() - 2 * 86400000);
  const d7 = new Date(now.getTime() - 7 * 86400000);
  const byType = (from: Date, to: Date) =>
    db.select({ type: securityEvents.type, n: count() }).from(securityEvents).where(and(gte(securityEvents.createdAt, from), lte(securityEvents.createdAt, to))).groupBy(securityEvents.type);
  const [last, prev, daily, latest] = await Promise.all([
    byType(d1, now),
    byType(d2, d1),
    db
      .select({ day: sql<string>`to_char(${securityEvents.createdAt} at time zone 'Asia/Dhaka', 'YYYY-MM-DD')`, type: securityEvents.type, n: count() })
      .from(securityEvents)
      .where(gte(securityEvents.createdAt, d7))
      .groupBy(sql`1`, securityEvents.type),
    db.select().from(securityEvents).orderBy(desc(securityEvents.createdAt)).limit(50),
  ]);
  const toMap = (rows: { type: string; n: number }[]) => Object.fromEntries(rows.map((r) => [r.type, r.n])) as Record<string, number>;
  return { last24: toMap(last), prev24: toMap(prev), daily, latest };
}
