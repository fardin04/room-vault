import "server-only";
import { db } from "@/server/db/client";
import type { SessionUser } from "@/server/auth/session";
import { assertCan } from "@/server/auth/authorize";
import { audit } from "@/server/audit/audit";
import { adminBookingRepo } from "@/server/db/repos/admin-booking.repo";
import { bookingRepo, type BookingRow } from "@/server/db/repos/booking.repo";
import { roomRepo } from "@/server/db/repos/room.repo";
import { userRepo } from "@/server/db/repos/user.repo";
import { AlreadyDecidedError, NotFoundError, PolicyError, ValidationError } from "@/server/errors";
import { enforceRateLimit } from "@/server/security/rate-limit";
import { notify } from "@/server/notify/notify";
import { realtime } from "@/server/notify/realtime";
import { evaluatePolicy } from "@/lib/policy/evaluate";
import { formatRange } from "@/lib/format";
import { minutesBetween } from "@/lib/time";
import type { CreateBookingInput } from "@/lib/validation/booking";
import { bookingAlternatives, effectiveStatus, newCode, pgCode, throwConflict } from "./booking.service";
import { getPolicy } from "./settings.service";

type Meta = { ip: string; userAgent: string };
const actorOf = (u: SessionUser) => ({ id: u.id, role: u.role });
const ago = (d: Date) => {
  const s = Math.max(1, Math.round((Date.now() - d.getTime()) / 1000));
  return s < 90 ? `${s} s ago` : s < 5400 ? `${Math.round(s / 60)} min ago` : `${Math.round(s / 3600)} h ago`;
};
const reasonOk = (r: string | undefined, field = "reason") => {
  if (!r || r.trim().length < 10) throw new ValidationError({ [field]: ["Write at least 10 characters"] }, "Write at least 10 characters.");
  return r.trim();
};

async function refFor(b: BookingRow) {
  const [room, requester] = await Promise.all([roomRepo.getById(b.roomId), userRepo.findById(b.userId)]);
  return { id: b.id, code: b.code, startAt: b.startAt, endAt: b.endAt, roomCode: room?.code ?? "", userId: b.userId, userEmail: requester?.email ?? "" };
}

async function alreadyDecided(id: string): Promise<never> {
  const last = await adminBookingRepo.lastDecision(id);
  const word = last?.toStatus ? `${last.toStatus[0].toUpperCase()}${last.toStatus.slice(1)}` : "Changed";
  throw new AlreadyDecidedError(last ? `${word} by ${last.by ?? "the system"} ${ago(last.at)}. Reload to see the latest.` : "This booking changed a moment ago. Reload to see the latest.");
}

/** Approve or reject one pending booking with optimistic locking (LOGIC.md §8). */
export async function decide(actor: SessionUser, id: string, version: number, decision: "approved" | "rejected", note: string | undefined, meta: Meta) {
  assertCan(actor, "booking.approve");
  await enforceRateLimit("adminDecision", actor.id, { ip: meta.ip, path: "/admin/requests" });
  const reason = decision === "rejected" ? reasonOk(note) : note?.trim() || null;
  const b = await bookingRepo.getWithRoom(id);
  if (!b) throw new NotFoundError();
  const updated = await db.transaction(async (tx) => {
    const u = await bookingRepo.updateIfState(tx, id, ["pending"], version, { status: decision, decidedBy: actor.id, decidedAt: new Date(), decisionNote: reason });
    if (!u) return null;
    await bookingRepo.insertEvent(tx, { bookingId: id, actorId: actor.id, fromStatus: "pending", toStatus: decision, note: reason });
    await audit(tx, actorOf(actor), decision === "approved" ? "booking.approve" : "booking.reject", { targetType: "booking", targetId: id, ip: meta.ip, userAgent: meta.userAgent });
    return u;
  });
  if (!updated) return alreadyDecided(id);
  await realtime.booking(updated);
  const ref = await refFor(updated);
  if (decision === "approved") await notify.approved(ref, reason);
  else {
    const policy = await getPolicy();
    const alt = await bookingAlternatives(b.room, { roomId: b.room.id, start: updated.startAt, end: updated.endAt, attendees: updated.attendees }, policy, new Date(), id).catch(() => null);
    const lines = [
      ...(alt?.sameRoomFreeSlots ?? []).map((s) => `${b.room.code} ${formatRange(s.start, s.end)}`),
      ...(alt?.similarRoomsSameTime ?? []).map((r) => `${r.code} (${r.capacity} seats) at the same time`),
    ];
    await notify.rejected(ref, reason!, lines);
  }
  return updated;
}

/** Approve or reject every pending week of a recurring series in one transaction. */
export async function decideSeries(actor: SessionUser, seriesId: string, decision: "approved" | "rejected", note: string | undefined, meta: Meta) {
  assertCan(actor, "booking.approve");
  const reason = decision === "rejected" ? reasonOk(note) : note?.trim() || null;
  const rows = await adminBookingRepo.seriesPending(seriesId);
  if (!rows.length) throw new NotFoundError();
  const done = await db.transaction(async (tx) => {
    const out: BookingRow[] = [];
    for (const b of rows) {
      const u = await bookingRepo.updateIfState(tx, b.id, ["pending"], b.version, { status: decision, decidedBy: actor.id, decidedAt: new Date(), decisionNote: reason });
      if (!u) continue;
      await bookingRepo.insertEvent(tx, { bookingId: b.id, actorId: actor.id, fromStatus: "pending", toStatus: decision, note: reason });
      out.push(u);
    }
    await audit(tx, actorOf(actor), `booking.series_${decision === "approved" ? "approve" : "reject"}`, { targetType: "series", targetId: seriesId, data: { count: out.length }, ip: meta.ip });
    return out;
  });
  for (const u of done) {
    await realtime.booking(u);
    const ref = await refFor(u);
    if (decision === "approved") await notify.approved(ref, reason);
    else await notify.rejected(ref, reason!, []);
  }
  return done.length;
}

/** Revoke an approved booking. Under 1 h before start it is an emergency revoke: the room code must be typed. */
export async function revoke(actor: SessionUser, id: string, reasonIn: string, confirmCode: string | undefined, meta: Meta) {
  assertCan(actor, "booking.revoke");
  const reason = reasonOk(reasonIn);
  const row = await bookingRepo.getWithRoom(id);
  if (!row) throw new NotFoundError();
  const b = row.booking;
  if (effectiveStatus(b) !== "approved") throw new AlreadyDecidedError("Only approved bookings that have not started can be revoked.");
  const minsLeft = minutesBetween(new Date(), b.startAt);
  if (minsLeft <= 0) throw new PolicyError([{ code: "REVOKE_CUTOFF", message: "This booking has already started." }]);
  const emergency = minsLeft < (await getPolicy()).revokeCutoffMin;
  if (emergency && confirmCode?.trim().toUpperCase() !== row.room.code.toUpperCase()) {
    throw new ValidationError({ emergencyConfirmCode: [`Type ${row.room.code} to confirm an emergency revoke`] }, `It starts in ${minsLeft} min. Type the room code ${row.room.code} to confirm.`);
  }
  const updated = await db.transaction(async (tx) => {
    const u = await bookingRepo.updateIfState(tx, id, ["approved"], b.version, { status: "revoked", revokeReason: reason, isEmergencyRevoke: emergency, decidedBy: actor.id, decidedAt: new Date() });
    if (!u) return null;
    await bookingRepo.insertEvent(tx, { bookingId: id, actorId: actor.id, fromStatus: "approved", toStatus: "revoked", note: reason, meta: { emergency } });
    await audit(tx, actorOf(actor), emergency ? "booking.revoke_emergency" : "booking.revoke", { targetType: "booking", targetId: id, ip: meta.ip, userAgent: meta.userAgent });
    return u;
  });
  if (!updated) return alreadyDecided(id);
  await realtime.booking(updated);
  await notify.revoked(await refFor(updated), reason, emergency);
  return { emergency };
}

/** Staff move a pending/approved booking (reason required). Status is kept; lead time and quota do not apply. */
export async function rescheduleByAdmin(actor: SessionUser, id: string, input: { start: Date; end: Date; roomId?: string }, reasonIn: string, meta: Meta) {
  assertCan(actor, "booking.approve");
  const reason = reasonOk(reasonIn);
  const row = await bookingRepo.getWithRoom(id);
  if (!row) throw new NotFoundError();
  const b = row.booking;
  if (!["pending", "approved"].includes(effectiveStatus(b))) throw new AlreadyDecidedError("This booking can no longer be moved.");
  const room = input.roomId ? await roomRepo.getActive(input.roomId) : row.room;
  if (!room) throw new NotFoundError();
  const policy = await getPolicy();
  const slot = { roomId: room.id, start: input.start, end: input.end, attendees: b.attendees };
  const v = evaluatePolicy({ input: slot, room, actor, policy, now: new Date(), activeCount: 0, direct: true });
  if (v.length) throw new PolicyError(v);
  if ((await bookingRepo.findConflicts(room.id, slot.start, slot.end, id)).length) await throwConflict(room, slot, policy, false, id);
  let updated: BookingRow | null;
  try {
    updated = await db.transaction(async (tx) => {
      const u = await bookingRepo.updateIfState(tx, id, ["pending", "approved"], b.version, { roomId: room.id, startAt: slot.start, endAt: slot.end });
      if (!u) return null;
      const change = { oldStart: b.startAt.toISOString(), oldEnd: b.endAt.toISOString(), newStart: slot.start.toISOString(), newEnd: slot.end.toISOString(), oldRoomId: b.roomId, newRoomId: room.id };
      await bookingRepo.insertEvent(tx, { bookingId: id, actorId: actor.id, fromStatus: b.status, toStatus: b.status, note: `Rescheduled by staff: ${reason}`, meta: change });
      await audit(tx, actorOf(actor), "booking.reschedule_admin", { targetType: "booking", targetId: id, data: change, ip: meta.ip, userAgent: meta.userAgent });
      return u;
    });
  } catch (e) {
    if (pgCode(e) === "23P01") return throwConflict(room, slot, policy, true, id);
    throw e;
  }
  if (!updated) return alreadyDecided(id);
  await realtime.booking(updated);
  if (updated.roomId !== b.roomId) await realtime.booking(b);
  await notify.rescheduled(await refFor(updated), reason);
  return updated;
}

/** Staff direct booking for official events: auto-approved, skips lead time/quota/type, never the DB constraint. */
export async function createDirect(actor: SessionUser, input: CreateBookingInput, meta: Meta) {
  assertCan(actor, "booking.approve");
  const room = await roomRepo.getActive(input.roomId);
  if (!room) throw new NotFoundError();
  const policy = await getPolicy();
  const v = evaluatePolicy({ input, room, actor, policy, now: new Date(), activeCount: 0, direct: true });
  if (v.length) throw new PolicyError(v);
  if ((await bookingRepo.findConflicts(room.id, input.start, input.end)).length) await throwConflict(room, input, policy, false);
  const code = await newCode();
  try {
    const created = await db.transaction(async (tx) => {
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
        status: "approved",
        isDirect: true,
        decidedBy: actor.id,
        decidedAt: new Date(),
      });
      await bookingRepo.insertEvent(tx, { bookingId: b.id, actorId: actor.id, toStatus: "approved", note: "Direct booking by staff" });
      await audit(tx, actorOf(actor), "booking.create_direct", { targetType: "booking", targetId: b.id, data: { roomId: room.id, code }, ip: meta.ip, userAgent: meta.userAgent });
      return b;
    });
    await realtime.booking(created);
    return created;
  } catch (e) {
    if (pgCode(e) === "23P01") return throwConflict(room, input, policy, true);
    throw e;
  }
}
