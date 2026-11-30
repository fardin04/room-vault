import "server-only";
import { randomInt } from "node:crypto";
import { db } from "@/server/db/client";
import type { SessionUser } from "@/server/auth/session";
import { assertCan } from "@/server/auth/authorize";
import { audit } from "@/server/audit/audit";
import { bookingRepo, type BookingRow } from "@/server/db/repos/booking.repo";
import { roomRepo, type RoomRow } from "@/server/db/repos/room.repo";
import { AlreadyDecidedError, ConflictError, NotFoundError, PolicyError, type ConflictDetail } from "@/server/errors";
import { enforceRateLimit } from "@/server/security/rate-limit";
import { isStaffRole } from "@/lib/rbac/permissions";
import { earliestValidStart, evaluatePolicy, rescheduleCutoffViolation, type Violation } from "@/lib/policy/evaluate";
import type { Policy } from "@/lib/policy/config";
import { overlapMinutes } from "@/lib/booking/overlap";
import { sameRoomSlots } from "@/lib/booking/alternatives";
import { dhakaDateKey, dhakaToUtc, minutesBetween, timeToMinutes } from "@/lib/time";
import { PURPOSE_LABEL, type BookingTab, type CreateBookingInput } from "@/lib/validation/booking";
import { getPolicy } from "./settings.service";
import { notify } from "@/server/notify/notify";
import { realtime } from "@/server/notify/realtime";

type Meta = { ip: string; userAgent: string };
type Slot = { roomId: string; start: Date; end: Date; attendees: number };
const actorOf = (u: SessionUser) => ({ id: u.id, role: u.role });

const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
async function newCode() {
  for (let i = 0; i < 5; i++) {
    const code = `RV-${Array.from({ length: 5 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("")}`;
    if (!(await bookingRepo.codeTaken(code))) return code;
  }
  throw new Error("Could not allocate a booking code");
}

/** Postgres error code, also when wrapped by Drizzle (cause). 23P01 = exclusion_violation. */
const pgCode = (e: unknown): string | undefined => {
  const err = e as { code?: string; cause?: { code?: string } };
  return err?.code ?? err?.cause?.code;
};

/** Status as the user should see it: lazy housekeeping until the scheduled job persists it (LOGIC.md §10). */
export function effectiveStatus(b: Pick<BookingRow, "status" | "startAt" | "endAt">, now = new Date()): BookingRow["status"] {
  if (b.status === "pending" && b.startAt <= now) return "expired";
  if (b.status === "approved" && b.endAt <= now) return "completed";
  return b.status;
}

async function conflictDetails(slot: Slot, excludeId?: string): Promise<ConflictDetail[]> {
  const rows = await bookingRepo.findConflicts(slot.roomId, slot.start, slot.end, excludeId);
  return rows.map((c) => ({
    start: c.startAt.toISOString(),
    end: c.endAt.toISOString(),
    status: c.status,
    label: PURPOSE_LABEL[c.purpose], // generic label, never the other person's name
    overlapMinutes: overlapMinutes(slot, { start: c.startAt, end: c.endAt }),
  }));
}

async function alternatives(room: RoomRow, slot: Slot, policy: Policy, now: Date, excludeId?: string) {
  const key = dhakaDateKey(slot.start);
  const open = dhakaToUtc(key, timeToMinutes(room.openTime));
  const close = dhakaToUtc(key, timeToMinutes(room.closeTime));
  const busy = (await bookingRepo.blocks([room.id], open, close)).filter((b) => b.id !== excludeId).map((b) => ({ start: b.startAt, end: b.endAt }));
  const dur = minutesBetween(slot.start, slot.end);
  const earliest = earliestValidStart(policy, room, dur, now) ?? now;
  const same = sameRoomSlots({ open, close, busy, requested: slot, earliest, stepMinutes: policy.stepMinutes });
  const similar = await roomRepo.similarFree(room.type, slot.attendees, slot.start, slot.end, room.id);
  return {
    sameRoomFreeSlots: same.map((s) => ({ start: s.start.toISOString(), end: s.end.toISOString() })),
    similarRoomsSameTime: similar,
  };
}

async function evaluate(actor: SessionUser, slot: Slot, excludeId?: string) {
  const room = await roomRepo.getActive(slot.roomId);
  if (!room) throw new NotFoundError();
  const [policy, activeCount] = await Promise.all([getPolicy(), bookingRepo.countActive(actor.id, new Date(), excludeId)]);
  const now = new Date();
  const violations = evaluatePolicy({ input: slot, room, actor, policy, now, activeCount });
  return { room, policy, now, violations };
}

/** Powers the live checks on the booking form (POST /availability/check). Never throws for rule problems. */
export async function checkSlot(actor: SessionUser, slot: Slot, excludeId?: string) {
  assertCan(actor, "booking.create");
  const { room, policy, now, violations } = await evaluate(actor, slot, excludeId);
  const conflicts = await conflictDetails(slot, excludeId);
  const lead = violations.find((v) => v.code === "LEAD_TIME");
  return {
    ok: !violations.length && !conflicts.length,
    violations,
    conflicts,
    earliestAllowedStart: lead?.earliestAllowedStart ?? null,
    alternatives: conflicts.length || violations.length ? await alternatives(room, slot, policy, now, excludeId) : null,
  };
}

async function throwConflict(room: RoomRow, slot: Slot, policy: Policy, raceDetected: boolean, excludeId?: string): Promise<never> {
  const conflicts = await conflictDetails(slot, excludeId);
  throw new ConflictError(
    raceDetected ? "Someone just booked this slot. The database blocked the second request." : `This time overlaps an existing booking in ${room.code}.`,
    {
      requested: { start: slot.start.toISOString(), end: slot.end.toISOString() },
      conflicts,
      raceDetected,
      alternatives: await alternatives(room, slot, policy, new Date(), excludeId),
    },
  );
}

/** Three-layer overlap defence (LOGIC.md §5): policy → friendly pre-check → the exclusion constraint. */
export { pgCode, conflictDetails, alternatives as bookingAlternatives, newCode, throwConflict };

export async function createBooking(actor: SessionUser, input: CreateBookingInput, meta: Meta) {
  assertCan(actor, "booking.create");
  await enforceRateLimit("bookingCreate", actor.id, { ip: meta.ip, path: "/bookings" });
  const { room, policy, violations } = await evaluate(actor, input);
  if (violations.length) throw new PolicyError(violations as Violation[]);
  if ((await bookingRepo.findConflicts(room.id, input.start, input.end)).length) await throwConflict(room, input, policy, false);

  const code = await newCode();
  let created: BookingRow;
  try {
    created = await db.transaction(async (tx) => {
      const b = await bookingRepo.insert(tx, {
        code,
        roomId: room.id,
        userId: actor.id,
        title: input.title,
        purpose: input.purpose,
        description: input.description ?? null,
        attendees: input.attendees,
        startAt: input.start,
        endAt: input.end,
        status: "pending",
      });
      await bookingRepo.insertEvent(tx, { bookingId: b.id, actorId: actor.id, toStatus: "pending" });
      await audit(tx, actorOf(actor), "booking.create", { targetType: "booking", targetId: b.id, data: { roomId: room.id, code }, ip: meta.ip, userAgent: meta.userAgent });
      return b;
    });
  } catch (e) {
    if (pgCode(e) === "23P01") return throwConflict(room, input, policy, true); // lost the race: layer 3 held
    throw e;
  }
  const ref = { id: created.id, code, startAt: created.startAt, endAt: created.endAt, roomCode: room.code, userId: actor.id, userEmail: actor.email };
  await Promise.all([notify.requestReceived(ref), notify.newRequest(ref), realtime.booking(created, "request.new")]);
  return created;
}

/** Owner or staff only; everyone else gets the same 404 as a missing booking (SECURITY.md S17). */
async function loadVisible(actor: SessionUser, id: string) {
  const row = await bookingRepo.getWithRoom(id);
  if (!row || (row.booking.userId !== actor.id && !isStaffRole(actor.role))) throw new NotFoundError();
  return row;
}

export async function getDetail(actor: SessionUser, id: string) {
  const row = await loadVisible(actor, id);
  const events = await bookingRepo.listEvents(id);
  const own = row.booking.userId === actor.id;
  return {
    booking: { ...row.booking, status: effectiveStatus(row.booking) },
    room: { id: row.room.id, code: row.room.code, name: row.room.name, building: row.room.building, floor: row.room.floor, capacity: row.room.capacity },
    requester: own || isStaffRole(actor.role) ? { name: row.requesterName, role: row.requesterRole } : null,
    events: events.map((e) => ({
      id: e.event.id,
      fromStatus: e.event.fromStatus,
      toStatus: e.event.toStatus,
      note: e.event.note,
      meta: e.event.meta as Record<string, unknown>,
      createdAt: e.event.createdAt.toISOString(),
      actor: e.actorName ? (e.event.actorId === actor.id ? "You" : e.actorRole && isStaffRole(e.actorRole) ? `${e.actorName} (staff)` : e.actorName) : "System",
    })),
    canCancel: own && ["pending", "approved"].includes(effectiveStatus(row.booking)),
    canReschedule: own && ["pending", "approved"].includes(effectiveStatus(row.booking)),
  };
}

export async function listMine(actor: SessionUser, tab: BookingTab, page: number) {
  const now = new Date();
  const rows = await bookingRepo.listMine(actor.id, tab, now, page);
  return {
    items: rows.slice(0, 20).map((r) => ({ ...r.booking, status: effectiveStatus(r.booking, now), roomCode: r.roomCode, roomName: r.roomName })),
    hasMore: rows.length > 20,
  };
}

export async function cancelBooking(actor: SessionUser, id: string, reason: string, meta: Meta) {
  const { booking: b } = await loadVisible(actor, id);
  if (b.userId !== actor.id) throw new NotFoundError();
  if (!["pending", "approved"].includes(effectiveStatus(b))) throw new AlreadyDecidedError("This booking can no longer be cancelled.");
  await db.transaction(async (tx) => {
    const updated = await bookingRepo.updateIfState(tx, id, ["pending", "approved"], b.version, { status: "cancelled", cancelReason: reason });
    if (!updated) throw new AlreadyDecidedError("This booking changed a moment ago. Reload and try again.");
    await bookingRepo.insertEvent(tx, { bookingId: id, actorId: actor.id, fromStatus: b.status, toStatus: "cancelled", note: reason });
    await audit(tx, actorOf(actor), "booking.cancel", { targetType: "booking", targetId: id, data: { from: b.status }, ip: meta.ip, userAgent: meta.userAgent });
  });
  await realtime.booking({ ...b, status: "cancelled" });
}

/** User reschedule (LOGIC.md §7): cut-off, every normal rule for the new slot, atomic move, approved → pending. */
export async function rescheduleByUser(actor: SessionUser, id: string, input: { start: Date; end: Date; roomId?: string }, meta: Meta) {
  await enforceRateLimit("bookingCreate", actor.id, { ip: meta.ip, path: "/bookings/reschedule" });
  const { booking: b } = await loadVisible(actor, id);
  if (b.userId !== actor.id) throw new NotFoundError();
  if (!["pending", "approved"].includes(effectiveStatus(b))) throw new AlreadyDecidedError("This booking can no longer be moved.");
  const policy = await getPolicy();
  const cutoff = rescheduleCutoffViolation(policy, { start: b.startAt, end: b.endAt }, new Date());
  if (cutoff) throw new PolicyError([cutoff]);

  const slot = { roomId: input.roomId ?? b.roomId, start: input.start, end: input.end, attendees: b.attendees };
  const { room, violations } = await evaluate(actor, slot, id);
  if (violations.length) throw new PolicyError(violations);
  if ((await bookingRepo.findConflicts(room.id, slot.start, slot.end, id)).length) await throwConflict(room, slot, policy, false, id);

  try {
    await db.transaction(async (tx) => {
      const updated = await bookingRepo.updateIfState(tx, id, ["pending", "approved"], b.version, {
        roomId: room.id,
        startAt: slot.start,
        endAt: slot.end,
        status: "pending",
        decidedBy: null,
        decidedAt: null,
        decisionNote: null,
      });
      if (!updated) throw new AlreadyDecidedError("This booking changed a moment ago. Reload and try again.");
      const change = { oldStart: b.startAt.toISOString(), oldEnd: b.endAt.toISOString(), newStart: slot.start.toISOString(), newEnd: slot.end.toISOString(), oldRoomId: b.roomId, newRoomId: room.id };
      await bookingRepo.insertEvent(tx, { bookingId: id, actorId: actor.id, fromStatus: b.status, toStatus: "pending", note: "Rescheduled by requester", meta: change });
      await audit(tx, actorOf(actor), "booking.reschedule", { targetType: "booking", targetId: id, data: change, ip: meta.ip, userAgent: meta.userAgent });
    });
  } catch (e) {
    if (pgCode(e) === "23P01") return throwConflict(room, slot, policy, true, id);
    throw e;
  }
  await realtime.booking({ id, roomId: room.id, userId: b.userId, startAt: slot.start, status: "pending" });
  if (room.id !== b.roomId) await realtime.booking({ ...b, status: "pending" });
}
