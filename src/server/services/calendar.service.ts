import "server-only";
import { and, asc, eq, gt, inArray, isNull } from "drizzle-orm";
import { createEvent, createEvents, type EventAttributes } from "ics";
import { appUrl } from "@/env";
import { db } from "@/server/db/client";
import { bookings, calendarFeeds, rooms } from "@/server/db/schema";
import type { SessionUser } from "@/server/auth/session";
import { auditStandalone } from "@/server/audit/audit";
import { randomToken, safeEqual, sha256Hex } from "@/server/crypto/tokens";
import { NotFoundError } from "@/server/errors";
import { getDetail } from "./booking.service";

// LOGIC.md §12. Times go out as UTC; calendar apps show them in the viewer's zone.

type Ev = { id: string; code: string; title: string; startAt: Date; endAt: Date; status: string; roomCode: string; roomName: string; building: string };

const toEvent = (b: Ev): EventAttributes => ({
  uid: `${b.id}@roomvault`,
  title: `${b.title} (${b.roomCode})`,
  description: `RoomVault booking ${b.code}. ${b.status === "approved" ? "Approved." : "Pending staff approval."}`,
  location: `${b.roomCode} ${b.roomName}, ${b.building}`,
  url: `${appUrl}/bookings/${b.id}`,
  start: b.startAt.getTime(),
  startInputType: "utc",
  startOutputType: "utc",
  end: b.endAt.getTime(),
  endInputType: "utc",
  endOutputType: "utc",
  status: b.status === "approved" ? "CONFIRMED" : "TENTATIVE",
  productId: "roomvault/ics",
});

/** .ics for one booking the caller may see (owner or staff; others get 404). */
export async function bookingIcs(actor: SessionUser, id: string) {
  const d = await getDetail(actor, id);
  const { value, error } = createEvent(
    toEvent({ id: d.booking.id, code: d.booking.code, title: d.booking.title, startAt: d.booking.startAt, endAt: d.booking.endAt, status: d.booking.status, roomCode: d.room.code, roomName: d.room.name, building: d.room.building }),
  );
  if (error || !value) throw new Error("Could not build calendar file");
  return { filename: `${d.booking.code}.ics`, body: value };
}

export async function feedStatus(actor: SessionUser) {
  const [f] = await db.select({ createdAt: calendarFeeds.createdAt, revokedAt: calendarFeeds.revokedAt }).from(calendarFeeds).where(eq(calendarFeeds.userId, actor.id)).limit(1);
  return f && !f.revokedAt ? { active: true as const, createdAt: f.createdAt } : { active: false as const };
}

/** Create or rotate the personal feed. The URL is returned once; only its SHA-256 is stored. */
export async function createOrRotateFeed(actor: SessionUser, meta: { ip: string }) {
  const token = randomToken(32);
  const tokenHash = sha256Hex(token);
  await db
    .insert(calendarFeeds)
    .values({ userId: actor.id, tokenHash })
    .onConflictDoUpdate({ target: calendarFeeds.userId, set: { tokenHash, revokedAt: null, createdAt: new Date() } });
  await auditStandalone({ id: actor.id, role: actor.role }, "calendar.feed_rotate", { targetType: "user", targetId: actor.id, ip: meta.ip });
  return `${appUrl}/api/cal/${token}.ics`;
}

export async function revokeFeed(actor: SessionUser, meta: { ip: string }) {
  await db.update(calendarFeeds).set({ revokedAt: new Date() }).where(eq(calendarFeeds.userId, actor.id));
  await auditStandalone({ id: actor.id, role: actor.role }, "calendar.feed_revoke", { targetType: "user", targetId: actor.id, ip: meta.ip });
}

/** Public-by-secret iCal feed: the user's future approved (CONFIRMED) and pending (TENTATIVE) bookings. */
export async function feedIcs(tokenParam: string) {
  const token = tokenParam.replace(/\.ics$/, "");
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) throw new NotFoundError();
  const hash = sha256Hex(token);
  const [f] = await db.select().from(calendarFeeds).where(and(eq(calendarFeeds.tokenHash, hash), isNull(calendarFeeds.revokedAt))).limit(1);
  if (!f || !safeEqual(f.tokenHash, hash)) throw new NotFoundError();
  const rows = await db
    .select({ id: bookings.id, code: bookings.code, title: bookings.title, startAt: bookings.startAt, endAt: bookings.endAt, status: bookings.status, roomCode: rooms.code, roomName: rooms.name, building: rooms.building })
    .from(bookings)
    .innerJoin(rooms, eq(rooms.id, bookings.roomId))
    .where(and(eq(bookings.userId, f.userId), inArray(bookings.status, ["pending", "approved"]), gt(bookings.endAt, new Date())))
    .orderBy(asc(bookings.startAt))
    .limit(500);
  const { value, error } = createEvents(rows.map(toEvent), { calName: "RoomVault bookings", productId: "roomvault/ics" });
  if (error) throw new Error("Could not build calendar feed");
  // An empty feed is still a valid calendar.
  return value ?? "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:roomvault/ics\r\nX-WR-CALNAME:RoomVault bookings\r\nEND:VCALENDAR\r\n";
}
