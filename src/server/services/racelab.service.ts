import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import { bookings, rooms } from "@/server/db/schema";
import type { SessionUser } from "@/server/auth/session";
import { assertCan } from "@/server/auth/authorize";
import { auditStandalone } from "@/server/audit/audit";
import { NotFoundError } from "@/server/errors";
import { dhakaDateKey, dhakaToUtc } from "@/lib/time";
import { newCode, pgCode } from "./booking.service";

const PARALLEL = 20;

async function demoRoom() {
  const [r] = await db.select().from(rooms).where(eq(rooms.isDemo, true)).limit(1);
  if (!r) throw new NotFoundError();
  return r;
}

/**
 * Race Lab (LOGIC.md §5.6): 20 inserts for the identical slot in parallel, each in its own transaction, skipping
 * the friendly pre-check on purpose. Only the exclusion constraint stands between them and a double booking.
 */
export async function runRaceLab(actor: SessionUser, meta: { ip: string }) {
  assertCan(actor, "racelab.run");
  const room = await demoRoom();
  const tomorrow = dhakaDateKey(new Date(Date.now() + 86400000));
  const start = dhakaToUtc(tomorrow, 10 * 60);
  const end = dhakaToUtc(tomorrow, 11 * 60);
  const codes = await Promise.all(Array.from({ length: PARALLEL }, () => newCode()));
  const t0 = performance.now();
  const results = await Promise.allSettled(
    codes.map(async (code, i) => {
      const s = performance.now();
      try {
        await db.transaction((tx) =>
          tx.insert(bookings).values({ code, roomId: room.id, userId: actor.id, title: `Race Lab request ${i + 1}`, purpose: "other", attendees: 1, startAt: start, endAt: end, status: "pending" }),
        );
        return { i: i + 1, outcome: "created" as const, ms: Math.round(performance.now() - s) };
      } catch (e) {
        return { i: i + 1, outcome: pgCode(e) === "23P01" ? ("rejected" as const) : ("error" as const), ms: Math.round(performance.now() - s) };
      }
    }),
  );
  const rows = results.map((r, i) => (r.status === "fulfilled" ? r.value : { i: i + 1, outcome: "error" as const, ms: 0 }));
  const summary = {
    created: rows.filter((r) => r.outcome === "created").length,
    rejected: rows.filter((r) => r.outcome === "rejected").length,
    errors: rows.filter((r) => r.outcome === "error").length,
    totalMs: Math.round(performance.now() - t0),
    slot: { start: start.toISOString(), end: end.toISOString(), room: room.code },
  };
  await auditStandalone({ id: actor.id, role: actor.role }, "racelab.run", { targetType: "room", targetId: room.id, data: { created: summary.created, rejected: summary.rejected, errors: summary.errors }, ip: meta.ip });
  return { summary, rows };
}

/** Deletes bookings in the demo room only (booking_events cascade). Never touches real rooms. */
export async function resetRaceLab(actor: SessionUser, meta: { ip: string }) {
  assertCan(actor, "racelab.run");
  const room = await demoRoom();
  const deleted = await db.delete(bookings).where(and(eq(bookings.roomId, room.id))).returning({ id: bookings.id });
  await auditStandalone({ id: actor.id, role: actor.role }, "racelab.reset", { targetType: "room", targetId: room.id, data: { deleted: deleted.length }, ip: meta.ip });
  return deleted.length;
}
