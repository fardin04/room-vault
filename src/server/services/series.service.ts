import "server-only";
import { randomUUID } from "node:crypto";
import { db } from "@/server/db/client";
import type { SessionUser } from "@/server/auth/session";
import { assertCan } from "@/server/auth/authorize";
import { audit } from "@/server/audit/audit";
import { bookingRepo, type BookingRow } from "@/server/db/repos/booking.repo";
import { roomRepo } from "@/server/db/repos/room.repo";
import { ConflictError, NotFoundError, PolicyError } from "@/server/errors";
import { enforceRateLimit } from "@/server/security/rate-limit";
import { notify } from "@/server/notify/notify";
import { realtime } from "@/server/notify/realtime";
import { evaluatePolicy, fitsOperatingHours } from "@/lib/policy/evaluate";
import { addMinutes, dhakaDateKey, minutesBetween } from "@/lib/time";
import { formatRange } from "@/lib/format";
import type { CreateBookingInput } from "@/lib/validation/booking";
import { newCode, pgCode } from "./booking.service";
import { getPolicy } from "./settings.service";

// Recurring weekly bookings (LOGIC.md §9): same weekday and time for N weeks. Lead time is checked on the
// first week, hours/horizon/clashes on every week. The whole series counts once toward the quota.

type Week = { date: string; start: string; end: string; status: "free" | "clash" | "unavailable"; note?: string };

async function load(actor: SessionUser, input: { roomId: string; start: Date; end: Date; attendees: number }, weeks: number) {
  assertCan(actor, "booking.create");
  const room = await roomRepo.getActive(input.roomId);
  if (!room) throw new NotFoundError();
  const policy = await getPolicy();
  const maxWeeks = policy.recurringWeeks[actor.role];
  if (!maxWeeks) throw new PolicyError([{ code: "VALIDATION", message: "Your role cannot make recurring bookings." }]);
  if (weeks < 2 || weeks > maxWeeks) throw new PolicyError([{ code: "VALIDATION", message: `Choose between 2 and ${maxWeeks} weeks.` }]);
  const activeCount = await bookingRepo.countActive(actor.id, new Date());
  const violations = evaluatePolicy({ input, room, actor, policy, now: new Date(), activeCount });
  return { room, policy, violations };
}

/** Per-week preview: which weeks are free, clash (with what), or fall outside hours / the booking horizon. */
export async function previewSeries(actor: SessionUser, input: { roomId: string; start: Date; end: Date; attendees: number }, weeks: number) {
  const { room, policy, violations } = await load(actor, input, weeks);
  const out: Week[] = [];
  for (let i = 0; i < weeks; i++) {
    const s = addMinutes(input.start, i * 7 * 24 * 60);
    const e = addMinutes(input.end, i * 7 * 24 * 60);
    const base = { date: dhakaDateKey(s), start: s.toISOString(), end: e.toISOString() };
    if (minutesBetween(new Date(), s) > policy.horizonDays * 1440) out.push({ ...base, status: "unavailable", note: `More than ${policy.horizonDays} days ahead` });
    else if (!fitsOperatingHours(s, e, room)) out.push({ ...base, status: "unavailable", note: "Outside opening hours" });
    else {
      const c = await bookingRepo.findConflicts(room.id, s, e);
      out.push(c.length ? { ...base, status: "clash", note: `Taken ${formatRange(c[0].startAt, c[0].endAt, false)}` } : { ...base, status: "free" });
    }
  }
  return { weeks: out, violations };
}

/** Creates every free, non-skipped week in one transaction. Any clash at insert time rolls back the whole series. */
export async function createSeries(actor: SessionUser, input: CreateBookingInput, weeks: number, skipDates: string[], meta: { ip: string; userAgent: string }) {
  await enforceRateLimit("bookingCreate", actor.id, { ip: meta.ip, path: "/bookings/series" });
  const preview = await previewSeries(actor, input, weeks);
  if (preview.violations.length) throw new PolicyError(preview.violations);
  const chosen = preview.weeks.filter((w) => w.status === "free" && !skipDates.includes(w.date));
  if (!chosen.length) throw new PolicyError([{ code: "VALIDATION", message: "No free weeks left to book. Change the time or the room." }]);
  const room = (await roomRepo.getActive(input.roomId))!;
  const seriesId = randomUUID();
  const codes = await Promise.all(chosen.map(() => newCode()));
  let created: BookingRow[];
  try {
    created = await db.transaction(async (tx) => {
      const rows: BookingRow[] = [];
      for (const [i, w] of chosen.entries()) {
        const b = await bookingRepo.insert(tx, {
          code: codes[i],
          roomId: room.id,
          userId: actor.id,
          title: input.title,
          purpose: input.purpose,
          description: input.description ?? null,
          attendees: input.attendees,
          startAt: new Date(w.start),
          endAt: new Date(w.end),
          status: "pending",
          seriesId,
        });
        await bookingRepo.insertEvent(tx, { bookingId: b.id, actorId: actor.id, toStatus: "pending", note: `Week ${i + 1} of a weekly series` });
        rows.push(b);
      }
      await audit(tx, { id: actor.id, role: actor.role }, "booking.create_series", { targetType: "series", targetId: seriesId, data: { roomId: room.id, weeks: rows.length }, ip: meta.ip, userAgent: meta.userAgent });
      return rows;
    });
  } catch (e) {
    if (pgCode(e) === "23P01") {
      throw new ConflictError("Someone just booked one of these weeks. Nothing was saved; check the weeks again.", {
        requested: { start: input.start.toISOString(), end: input.end.toISOString() },
        conflicts: [],
        raceDetected: true,
        alternatives: null,
      });
    }
    throw e;
  }
  const first = created[0];
  const ref = { id: first.id, code: first.code, startAt: first.startAt, endAt: first.endAt, roomCode: room.code, userId: actor.id, userEmail: actor.email };
  await Promise.all([notify.requestReceived(ref), notify.newRequest(ref), ...created.map((b) => realtime.booking(b, "request.new"))]);
  return { first, count: created.length };
}
