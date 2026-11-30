import "server-only";
import { and, asc, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import { db } from "@/server/db/client";
import { bookings, rooms } from "@/server/db/schema";
import type { SessionUser } from "@/server/auth/session";
import { isStaffRole } from "@/lib/rbac/permissions";

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

/** Command palette search: rooms by code/name; bookings by code (your own, or all for staff). */
export async function quickSearch(actor: SessionUser, q: string) {
  const term = `%${escapeLike(q.trim().slice(0, 40))}%`;
  const bookingScope: SQL[] = [ilike(bookings.code, term)];
  if (!isStaffRole(actor.role)) bookingScope.push(eq(bookings.userId, actor.id));
  const [roomRows, bookingRows] = await Promise.all([
    db
      .select({ id: rooms.id, code: rooms.code, name: rooms.name })
      .from(rooms)
      .where(and(eq(rooms.isActive, true), eq(rooms.isDemo, false), or(ilike(rooms.code, term), ilike(rooms.name, term))))
      .orderBy(asc(rooms.code))
      .limit(6),
    db
      .select({ id: bookings.id, code: bookings.code, title: bookings.title })
      .from(bookings)
      .where(and(...bookingScope))
      .orderBy(desc(bookings.createdAt))
      .limit(6),
  ]);
  return { rooms: roomRows, bookings: bookingRows };
}
