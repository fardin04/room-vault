import "server-only";
import { desc, sql } from "drizzle-orm";
import { env } from "@/env";
import { db, type Tx } from "@/server/db/client";
import { auditLogs } from "@/server/db/schema";
import { ipHmac } from "@/server/crypto/hmac";
import type { Role } from "@/lib/rbac/permissions";
import { chainHash, GENESIS_HASH } from "./chain";

const AUDIT_KEY = Buffer.from(env.AUDIT_HMAC_KEY, "base64");
const CHAIN_LOCK = 727274;

export type AuditActor = { id: string; role: Role } | null;
export type AuditInput = {
  targetType?: string;
  targetId?: string;
  /** Before/after values. Never secrets, OTPs, tokens or decrypted PII. */
  data?: Record<string, unknown>;
  ip?: string;
  userAgent?: string;
};

/** Appends one entry to the tamper-evident chain. Must run inside a transaction (the lock is transaction-scoped). */
export async function audit(tx: Tx, actor: AuditActor, action: string, input: AuditInput = {}) {
  await tx.execute(sql`select pg_advisory_xact_lock(${CHAIN_LOCK})`);
  const [last] = await tx.select({ hash: auditLogs.hash }).from(auditLogs).orderBy(desc(auditLogs.seq)).limit(1);
  const prevHash = last?.hash ?? GENESIS_HASH;
  const entry = {
    createdAt: new Date().toISOString(),
    actorId: actor?.id ?? null,
    action,
    targetType: input.targetType ?? null,
    targetId: input.targetId ?? null,
    meta: input.data ?? {},
  };
  await tx.insert(auditLogs).values({
    createdAt: new Date(entry.createdAt),
    actorId: entry.actorId,
    actorRole: actor?.role ?? null,
    action,
    targetType: entry.targetType,
    targetId: entry.targetId,
    meta: entry.meta,
    ipHmac: input.ip ? ipHmac(input.ip) : null,
    userAgent: input.userAgent?.slice(0, 200) ?? null,
    prevHash,
    hash: chainHash(AUDIT_KEY, prevHash, entry),
  });
}

/** For actions that are not already in a transaction (logins, OTP checks). */
export const auditStandalone = (actor: AuditActor, action: string, input?: AuditInput) =>
  db.transaction((tx) => audit(tx, actor, action, input));

export { AUDIT_KEY };
