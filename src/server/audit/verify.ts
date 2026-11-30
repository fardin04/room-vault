import "server-only";
import { asc, gt } from "drizzle-orm";
import { db } from "@/server/db/client";
import { auditLogs } from "@/server/db/schema";
import { AUDIT_KEY } from "./audit";
import { GENESIS_HASH, verifyEntries } from "./chain";

const BATCH = 1000;

/** Walks the whole chain in batches of 1,000 (LOGIC.md §14). */
export async function verifyAuditChain(): Promise<{ ok: true; checked: number } | { ok: false; checked: number; brokenAtSeq: number }> {
  let afterSeq = 0;
  let prev = GENESIS_HASH;
  let checked = 0;
  for (;;) {
    const rows = await db.select().from(auditLogs).where(gt(auditLogs.seq, afterSeq)).orderBy(asc(auditLogs.seq)).limit(BATCH);
    if (!rows.length) return { ok: true, checked };
    // created_at round-trips through Postgres at microsecond precision; the app writes millisecond ISO strings.
    const entries = rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
    const { brokenAtSeq, lastHash } = verifyEntries(AUDIT_KEY, entries, prev);
    if (brokenAtSeq !== null) return { ok: false, checked: checked + entries.findIndex((e) => e.seq === brokenAtSeq), brokenAtSeq };
    checked += rows.length;
    prev = lastHash;
    afterSeq = rows[rows.length - 1].seq;
  }
}
