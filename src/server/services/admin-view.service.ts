import "server-only";
import type { SessionUser } from "@/server/auth/session";
import { assertCan } from "@/server/auth/authorize";
import { auditStandalone } from "@/server/audit/audit";
import { decryptField, piiAad } from "@/server/crypto/field-encryption";
import { adminBookingRepo } from "@/server/db/repos/admin-booking.repo";
import { bookingRepo } from "@/server/db/repos/booking.repo";
import { roomRepo } from "@/server/db/repos/room.repo";
import { NotFoundError } from "@/server/errors";
import { dhakaDateKey } from "@/lib/time";
import { dayWindow } from "./room.service";
import { effectiveStatus } from "./booking.service";

const STATUS_FILTERS = {
  pending: ["pending"],
  approved: ["approved"],
  decided: ["approved", "rejected", "revoked", "cancelled"],
  all: ["pending", "approved", "rejected", "cancelled", "revoked", "expired", "completed"],
} as const;
export type RequestFilter = { status?: keyof typeof STATUS_FILTERS; type?: string; roomId?: string; date?: string; role?: string };

export async function listRequests(actor: SessionUser, f: RequestFilter) {
  assertCan(actor, "booking.approve");
  const day = f.date ? dayWindow(f.date) : null;
  const rows = await adminBookingRepo.listRequests({ statuses: [...STATUS_FILTERS[f.status ?? "pending"]], type: f.type, roomId: f.roomId, role: f.role, from: day?.from, to: day?.to });
  // One query for every room/day the rows touch, for the mini timelines.
  const keys = [...new Set(rows.map((r) => `${r.booking.roomId}|${dhakaDateKey(r.booking.startAt)}`))];
  const dayBlocks = new Map<string, { start: string; end: string; status: "pending" | "approved"; label: string; self: boolean }[]>();
  await Promise.all(
    keys.map(async (k) => {
      const [roomId, dateKey] = k.split("|");
      const w = dayWindow(dateKey);
      const blocks = await bookingRepo.blocks([roomId], w.from, w.to);
      dayBlocks.set(k, blocks.map((b) => ({ start: b.startAt.toISOString(), end: b.endAt.toISOString(), status: b.status as "pending", label: "", self: false, id: b.id })));
    }),
  );
  return rows.map((r) => {
    const k = `${r.booking.roomId}|${dhakaDateKey(r.booking.startAt)}`;
    return {
      ...r,
      booking: { ...r.booking, status: effectiveStatus(r.booking) },
      dayBlocks: (dayBlocks.get(k) ?? []).map((b) => ({ ...b, self: (b as { id?: string }).id === r.booking.id })),
    };
  });
}

/** Full request for staff, including the requester's decrypted university ID and phone (audited as user.pii_view). */
export async function getRequestDetail(actor: SessionUser, id: string, meta: { ip: string }) {
  assertCan(actor, "booking.approve");
  const r = await adminBookingRepo.getRequest(id);
  if (!r) throw new NotFoundError();
  const dec = (v: string | null, col: "uni_id_enc" | "phone_enc") => {
    if (!v) return null;
    try {
      return decryptField(v, piiAad(col, r.requesterId));
    } catch {
      return null;
    }
  };
  const pii = { universityId: dec(r.uniIdEnc, "uni_id_enc"), phone: dec(r.phoneEnc, "phone_enc") };
  if (pii.universityId || pii.phone) {
    await auditStandalone({ id: actor.id, role: actor.role }, "user.pii_view", { targetType: "user", targetId: r.requesterId, data: { context: "request", bookingId: id }, ip: meta.ip });
  }
  const dateKey = dhakaDateKey(r.booking.startAt);
  const w = dayWindow(dateKey);
  const blocks = await bookingRepo.blocks([r.booking.roomId], w.from, w.to);
  const events = await bookingRepo.listEvents(id);
  const room = await roomRepo.getById(r.booking.roomId);
  return {
    ...r,
    booking: { ...r.booking, status: effectiveStatus(r.booking) },
    pii,
    dateKey,
    room,
    dayBlocks: blocks.map((b) => ({ start: b.startAt.toISOString(), end: b.endAt.toISOString(), status: b.status as "pending" | "approved", label: b.id === id ? "This request" : "", self: b.id === id })),
    events: events.map((e) => ({ id: e.event.id, toStatus: e.event.toStatus, note: e.event.note, at: e.event.createdAt.toISOString(), by: e.actorName ?? "System" })),
  };
}

export async function overview(actor: SessionUser) {
  assertCan(actor, "booking.approve");
  const now = new Date();
  const key = dhakaDateKey(now);
  const w = dayWindow(key);
  const [kpis, urgent, today, rooms] = await Promise.all([
    adminBookingRepo.kpis(now, w.from, w.to),
    adminBookingRepo.listRequests({ statuses: ["pending"] }),
    adminBookingRepo.calendar(w.from, w.to),
    roomRepo.search({}),
  ]);
  return { dateKey: key, kpis, urgent: urgent.slice(0, 8), today, rooms };
}

/** Staff calendar: every active booking (with titles) for a day or a 7-day week. */
export async function calendar(actor: SessionUser, dateKey: string, view: "day" | "week") {
  assertCan(actor, "booking.approve");
  const from = dayWindow(dateKey).from;
  const to = new Date(from.getTime() + (view === "week" ? 7 : 1) * 86400000);
  const [rows, rooms] = await Promise.all([adminBookingRepo.calendar(from, to), roomRepo.search({})]);
  return { rows, rooms };
}
