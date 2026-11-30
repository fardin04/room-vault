import "server-only";
import { and, asc, count, desc, eq, gt, gte, inArray, lt, lte, sql, type SQL } from "drizzle-orm";
import { db } from "@/server/db/client";
import { bookingEvents, bookings, clubs, rooms, user } from "@/server/db/schema";

// Staff-only reads. Callers must have checked booking.approve (or room.manage) first.

const requestSelect = {
  booking: bookings,
  roomCode: rooms.code,
  roomName: rooms.name,
  roomType: rooms.type,
  roomCapacity: rooms.capacity,
  requesterName: user.name,
  requesterEmail: user.email,
  requesterRole: user.role,
  clubVerified: user.clubVerified,
  isClubModerator: user.isClubModerator,
  clubName: clubs.name,
};

export const adminBookingRepo = {
  async listRequests(f: { statuses: (typeof bookings.$inferSelect)["status"][]; type?: string; roomId?: string; from?: Date; to?: Date; role?: string }) {
    const where: SQL[] = [inArray(bookings.status, f.statuses)];
    if (f.type) where.push(eq(rooms.type, f.type as "classroom"));
    if (f.roomId) where.push(eq(bookings.roomId, f.roomId));
    if (f.from) where.push(gte(bookings.startAt, f.from));
    if (f.to) where.push(lt(bookings.startAt, f.to));
    if (f.role) where.push(eq(user.role, f.role as "student"));
    if (f.statuses.length === 1 && f.statuses[0] === "pending") where.push(gt(bookings.startAt, new Date()));
    return db
      .select(requestSelect)
      .from(bookings)
      .innerJoin(rooms, eq(rooms.id, bookings.roomId))
      .innerJoin(user, eq(user.id, bookings.userId))
      .leftJoin(clubs, eq(clubs.id, user.clubId))
      .where(and(...where))
      .orderBy(asc(bookings.startAt))
      .limit(200);
  },

  async getRequest(id: string) {
    const [r] = await db
      .select({ ...requestSelect, uniIdEnc: user.uniIdEnc, phoneEnc: user.phoneEnc, requesterId: user.id, department: user.department })
      .from(bookings)
      .innerJoin(rooms, eq(rooms.id, bookings.roomId))
      .innerJoin(user, eq(user.id, bookings.userId))
      .leftJoin(clubs, eq(clubs.id, user.clubId))
      .where(eq(bookings.id, id))
      .limit(1);
    return r ?? null;
  },

  /** Who decided last and when, for "Already approved by Admin Rahim 20 s ago". */
  async lastDecision(bookingId: string) {
    const [r] = await db
      .select({ toStatus: bookingEvents.toStatus, at: bookingEvents.createdAt, by: user.name })
      .from(bookingEvents)
      .leftJoin(user, eq(user.id, bookingEvents.actorId))
      .where(eq(bookingEvents.bookingId, bookingId))
      .orderBy(desc(bookingEvents.createdAt))
      .limit(1);
    return r ?? null;
  },

  async seriesPending(seriesId: string) {
    return db.select().from(bookings).where(and(eq(bookings.seriesId, seriesId), eq(bookings.status, "pending"), gt(bookings.startAt, new Date())));
  },

  /** All active bookings overlapping a window, with titles: the staff calendar. */
  async calendar(from: Date, to: Date) {
    return db
      .select({ id: bookings.id, roomId: bookings.roomId, roomCode: rooms.code, startAt: bookings.startAt, endAt: bookings.endAt, status: bookings.status, title: bookings.title, code: bookings.code, purpose: bookings.purpose })
      .from(bookings)
      .innerJoin(rooms, eq(rooms.id, bookings.roomId))
      .where(and(inArray(bookings.status, ["pending", "approved"]), lt(bookings.startAt, to), gt(bookings.endAt, from)))
      .orderBy(asc(bookings.startAt));
  },

  async kpis(now: Date, dayStart: Date, dayEnd: Date) {
    const in6h = new Date(now.getTime() + 6 * 3600000);
    const [[pending], [soon], [approvedToday], [inUse]] = await Promise.all([
      db.select({ n: count() }).from(bookings).where(and(eq(bookings.status, "pending"), gt(bookings.startAt, now))),
      db.select({ n: count() }).from(bookings).where(and(eq(bookings.status, "pending"), gt(bookings.startAt, now), lte(bookings.startAt, in6h))),
      db.select({ n: count() }).from(bookings).where(and(eq(bookings.status, "approved"), gte(bookings.decidedAt, dayStart), lt(bookings.decidedAt, dayEnd))),
      db.select({ n: sql<number>`count(distinct ${bookings.roomId})::int` }).from(bookings).where(and(eq(bookings.status, "approved"), lte(bookings.startAt, now), gt(bookings.endAt, now))),
    ]);
    return { pending: pending.n, startingSoon: soon.n, approvedToday: approvedToday.n, roomsInUse: inUse.n };
  },
};
