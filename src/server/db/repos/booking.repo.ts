import "server-only";
import { and, asc, desc, eq, gt, inArray, lt, lte, ne, or, sql, type SQL } from "drizzle-orm";
import { db, type Tx } from "@/server/db/client";
import { bookingEvents, bookings, rooms, user } from "@/server/db/schema";
import type { BookingTab } from "@/lib/validation/booking";

export type BookingRow = typeof bookings.$inferSelect;
type Exec = typeof db | Tx;

const ACTIVE = inArray(bookings.status, ["pending", "approved"]);
const overlapping = (start: Date, end: Date) => and(lt(bookings.startAt, end), gt(bookings.endAt, start));

export const bookingRepo = {
  /** Active bookings in a room overlapping [start, end) (half-open). The DB constraint is the real guarantee. */
  async findConflicts(roomId: string, start: Date, end: Date, excludeId?: string, exec: Exec = db) {
    const where: SQL[] = [eq(bookings.roomId, roomId), ACTIVE, overlapping(start, end)!];
    if (excludeId) where.push(ne(bookings.id, excludeId));
    return exec
      .select({ id: bookings.id, startAt: bookings.startAt, endAt: bookings.endAt, status: bookings.status, purpose: bookings.purpose })
      .from(bookings)
      .where(and(...where))
      .orderBy(asc(bookings.startAt));
  },

  /** Active bookings for these rooms overlapping a window: timelines and alternatives. No personal data. */
  async blocks(roomIds: string[], from: Date, to: Date) {
    if (!roomIds.length) return [];
    return db
      .select({ id: bookings.id, roomId: bookings.roomId, startAt: bookings.startAt, endAt: bookings.endAt, status: bookings.status, purpose: bookings.purpose })
      .from(bookings)
      .where(and(inArray(bookings.roomId, roomIds), ACTIVE, overlapping(from, to)))
      .orderBy(asc(bookings.startAt));
  },

  /** Quota count: pending not yet started + approved not yet ended. A recurring series counts once. */
  async countActive(userId: string, now: Date, excludeId?: string) {
    const where: SQL[] = [
      eq(bookings.userId, userId),
      or(and(eq(bookings.status, "pending"), gt(bookings.startAt, now)), and(eq(bookings.status, "approved"), gt(bookings.endAt, now)))!,
    ];
    if (excludeId) where.push(ne(bookings.id, excludeId));
    const [r] = await db
      .select({ n: sql<number>`count(distinct coalesce(${bookings.seriesId}, ${bookings.id}))::int` })
      .from(bookings)
      .where(and(...where));
    return r?.n ?? 0;
  },

  async insert(tx: Tx, values: typeof bookings.$inferInsert) {
    const [b] = await tx.insert(bookings).values(values).returning();
    return b;
  },

  async codeTaken(code: string) {
    const [r] = await db.select({ id: bookings.id }).from(bookings).where(eq(bookings.code, code)).limit(1);
    return Boolean(r);
  },

  /** Booking with its room and requester. Callers enforce who may see it. */
  async getWithRoom(id: string) {
    const [r] = await db
      .select({ booking: bookings, room: rooms, requesterName: user.name, requesterEmail: user.email, requesterRole: user.role })
      .from(bookings)
      .innerJoin(rooms, eq(rooms.id, bookings.roomId))
      .innerJoin(user, eq(user.id, bookings.userId))
      .where(eq(bookings.id, id))
      .limit(1);
    return r ?? null;
  },

  async listMine(userId: string, tab: BookingTab, now: Date, page: number, pageSize = 20) {
    const tabWhere: Record<BookingTab, SQL> = {
      upcoming: and(eq(bookings.status, "approved"), gt(bookings.endAt, now))!,
      pending: and(eq(bookings.status, "pending"), gt(bookings.startAt, now))!,
      past: or(eq(bookings.status, "completed"), and(eq(bookings.status, "approved"), lte(bookings.endAt, now)))!,
      closed: or(
        inArray(bookings.status, ["rejected", "cancelled", "revoked", "expired"]),
        and(eq(bookings.status, "pending"), lte(bookings.startAt, now)),
      )!,
    };
    const order = tab === "upcoming" || tab === "pending" ? asc(bookings.startAt) : desc(bookings.startAt);
    return db
      .select({ booking: bookings, roomCode: rooms.code, roomName: rooms.name })
      .from(bookings)
      .innerJoin(rooms, eq(rooms.id, bookings.roomId))
      .where(and(eq(bookings.userId, userId), tabWhere[tab]))
      .orderBy(order)
      .limit(pageSize + 1)
      .offset((page - 1) * pageSize);
  },

  /** Optimistic update: only applies when the row is still in one of `from` statuses at `version`. */
  async updateIfState(tx: Tx, id: string, from: BookingRow["status"][], version: number, set: Partial<typeof bookings.$inferInsert>) {
    const [b] = await tx
      .update(bookings)
      .set({ ...set, version: version + 1 })
      .where(and(eq(bookings.id, id), inArray(bookings.status, from), eq(bookings.version, version)))
      .returning();
    return b ?? null;
  },

  async insertEvent(tx: Tx, e: typeof bookingEvents.$inferInsert) {
    await tx.insert(bookingEvents).values(e);
  },

  async listEvents(bookingId: string) {
    return db
      .select({ event: bookingEvents, actorName: user.name, actorRole: user.role })
      .from(bookingEvents)
      .leftJoin(user, eq(user.id, bookingEvents.actorId))
      .where(eq(bookingEvents.bookingId, bookingId))
      .orderBy(asc(bookingEvents.createdAt));
  },
};
