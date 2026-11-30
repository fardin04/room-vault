import "server-only";
import { and, arrayContains, asc, eq, gte, ilike, ne, sql } from "drizzle-orm";
import { db } from "@/server/db/client";
import { rooms } from "@/server/db/schema";

export type RoomRow = typeof rooms.$inferSelect;

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

export const roomRepo = {
  /** Active, non-demo rooms matching the filters (SECURITY.md S13: ILIKE input escaped, all values parameterised). */
  async search(f: { type?: RoomRow["type"]; capacity?: number; building?: string; features?: string[] }) {
    const where = [eq(rooms.isActive, true), eq(rooms.isDemo, false)];
    if (f.type) where.push(eq(rooms.type, f.type));
    if (f.capacity) where.push(gte(rooms.capacity, f.capacity));
    if (f.building) where.push(ilike(rooms.building, `%${escapeLike(f.building)}%`));
    if (f.features?.length) where.push(arrayContains(rooms.features, f.features));
    return db.select().from(rooms).where(and(...where)).orderBy(asc(rooms.code));
  },
  async getById(id: string) {
    const [r] = await db.select().from(rooms).where(eq(rooms.id, id)).limit(1);
    return r ?? null;
  },
  /** Bookable room: active, and the hidden demo room only when explicitly allowed (Race Lab). */
  async getActive(id: string, allowDemo = false) {
    const r = await this.getById(id);
    return r && r.isActive && (allowDemo || !r.isDemo) ? r : null;
  },
  /** Same type, fits the group, free for [start, end): smallest that fits first (LOGIC.md §5.5 step 2). */
  async similarFree(type: RoomRow["type"], attendees: number, start: Date, end: Date, excludeRoomId: string, limit = 3) {
    return db
      .select({ id: rooms.id, code: rooms.code, name: rooms.name, type: rooms.type, capacity: rooms.capacity })
      .from(rooms)
      .where(
        and(
          eq(rooms.type, type),
          eq(rooms.isActive, true),
          eq(rooms.isDemo, false),
          ne(rooms.id, excludeRoomId),
          gte(rooms.capacity, attendees),
          sql`not exists (select 1 from bookings b where b.room_id = ${rooms.id} and b.status in ('pending','approved')
              and b.start_at < ${end.toISOString()}::timestamptz and b.end_at > ${start.toISOString()}::timestamptz)`,
          sql`(${start.toISOString()}::timestamptz at time zone 'Asia/Dhaka')::time >= ${rooms.openTime}`,
          sql`(${end.toISOString()}::timestamptz at time zone 'Asia/Dhaka')::time <= ${rooms.closeTime}`,
        ),
      )
      .orderBy(asc(rooms.capacity), asc(rooms.code))
      .limit(limit);
  },
};
