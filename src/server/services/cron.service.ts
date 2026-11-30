import "server-only";
import { and, asc, eq, gte, inArray, lt, lte } from "drizzle-orm";
import { appUrl } from "@/env";
import { db } from "@/server/db/client";
import { bookingEvents, bookings, rooms, user } from "@/server/db/schema";
import { auditStandalone } from "@/server/audit/audit";
import { kv } from "@/server/security/store";
import { sendEmail } from "@/server/notify/email";
import { notificationRepo } from "@/server/db/repos/notification.repo";
import { realtime } from "@/server/notify/realtime";
import { bookingExpiredEmail, bookingReminderEmail, pendingDigestEmail } from "@/emails/templates";
import { formatDate, formatRange } from "@/lib/format";
import { dhakaDateKey } from "@/lib/time";
import { dayWindow } from "./room.service";

const when = (s: Date, e: Date) => `${formatDate(s)}, ${formatRange(s, e, false)}`;
const link = (path: string) => `${appUrl}${path}`;

/**
 * Persists lazy statuses (LOGIC.md §10): pending past start → expired (requester told), approved past end → completed.
 * Idempotent: the WHERE clauses only match rows that still need the change.
 */
export async function housekeeping() {
  const now = new Date();
  const result = await db.transaction(async (tx) => {
    const expired = await tx
      .update(bookings)
      .set({ status: "expired" })
      .where(and(eq(bookings.status, "pending"), lte(bookings.startAt, now)))
      .returning({ id: bookings.id, code: bookings.code, userId: bookings.userId, roomId: bookings.roomId, startAt: bookings.startAt, endAt: bookings.endAt });
    const completed = await tx
      .update(bookings)
      .set({ status: "completed" })
      .where(and(eq(bookings.status, "approved"), lte(bookings.endAt, now)))
      .returning({ id: bookings.id });
    const events = [
      ...expired.map((b) => ({ bookingId: b.id, actorId: null, fromStatus: "pending" as const, toStatus: "expired" as const, note: "No decision before the start time" })),
      ...completed.map((b) => ({ bookingId: b.id, actorId: null, fromStatus: "approved" as const, toStatus: "completed" as const })),
    ];
    if (events.length) await tx.insert(bookingEvents).values(events);
    return { expired, completed: completed.length };
  });

  if (result.expired.length) {
    const ids = [...new Set(result.expired.map((b) => b.userId))];
    const [people, roomRows] = await Promise.all([
      db.select({ id: user.id, email: user.email }).from(user).where(inArray(user.id, ids)),
      db.select({ id: rooms.id, code: rooms.code }).from(rooms),
    ]);
    await notificationRepo.insertMany(
      result.expired.map((b) => ({ userId: b.userId, type: "booking.expired", title: `${b.code} expired`, body: "No decision was made before the start time.", link: `/bookings/${b.id}` })),
    );
    for (const b of result.expired) {
      const email = people.find((p) => p.id === b.userId)?.email;
      const room = roomRows.find((r) => r.id === b.roomId)?.code ?? "";
      if (email) await sendEmail(email, bookingExpiredEmail({ code: b.code, room, when: when(b.startAt, b.endAt), link: link(`/bookings/${b.id}`) }), "P1").catch(() => false);
    }
  }
  return { expired: result.expired.length, completed: result.completed };
}

/** 4-hourly digest (LOGIC.md §11): one email per active admin when anything is pending, urgent first. */
export async function pendingDigest() {
  const hk = await housekeeping();
  const now = new Date();
  const pending = await db
    .select({ id: bookings.id, startAt: bookings.startAt, endAt: bookings.endAt, title: bookings.title, roomCode: rooms.code })
    .from(bookings)
    .innerJoin(rooms, eq(rooms.id, bookings.roomId))
    .where(and(eq(bookings.status, "pending"), gte(bookings.startAt, now)))
    .orderBy(asc(bookings.startAt));
  if (!pending.length) {
    await auditStandalone(null, "cron.pending_digest", { data: { pending: 0, sent: 0, ...hk } });
    return { pending: 0, sent: 0, ...hk };
  }
  const urgent = pending
    .filter((p) => p.startAt.getTime() - now.getTime() <= 6 * 3600000)
    .map((p) => ({ line: `${p.roomCode}, ${when(p.startAt, p.endAt)}: ${p.title}` }));
  const staff = await notificationRepo.staffRecipients();
  await notificationRepo.insertMany(
    staff.map((s) => ({ userId: s.id, type: "digest", title: `${pending.length} requests waiting`, body: urgent.length ? `${urgent.length} start within 6 hours` : "Oldest first in the queue", link: "/admin/requests" })),
  );
  await realtime.notification(staff.map((s) => s.id));
  let sent = 0;
  for (const s of staff) {
    if (await sendEmail(s.email, pendingDigestEmail(pending.length, urgent, link("/admin/requests")), "P1").catch(() => false)) sent++;
  }
  await auditStandalone(null, "cron.pending_digest", { data: { pending: pending.length, urgent: urgent.length, sent, ...hk } });
  return { pending: pending.length, urgent: urgent.length, sent, ...hk };
}

/** Daily job (7 PM Dhaka): housekeeping + "your booking is tomorrow" reminders. Each reminder is sent once. */
export async function daily() {
  const hk = await housekeeping();
  const tomorrow = dhakaDateKey(new Date(Date.now() + 86400000));
  const w = dayWindow(tomorrow);
  const rows = await db
    .select({ id: bookings.id, code: bookings.code, startAt: bookings.startAt, endAt: bookings.endAt, userId: bookings.userId, email: user.email, roomCode: rooms.code })
    .from(bookings)
    .innerJoin(user, eq(user.id, bookings.userId))
    .innerJoin(rooms, eq(rooms.id, bookings.roomId))
    .where(and(eq(bookings.status, "approved"), gte(bookings.startAt, w.from), lt(bookings.startAt, w.to)));
  let reminded = 0;
  for (const b of rows) {
    const key = `reminded:${b.id}`;
    if (await kv.get(key)) continue;
    await kv.set(key, "1", 2 * 86400);
    await notificationRepo.insertMany([{ userId: b.userId, type: "booking.reminder", title: `Tomorrow: ${b.roomCode}`, body: when(b.startAt, b.endAt), link: `/bookings/${b.id}` }]);
    if (await sendEmail(b.email, bookingReminderEmail({ code: b.code, room: b.roomCode, when: when(b.startAt, b.endAt), link: link(`/bookings/${b.id}`) }), "P2").catch(() => false)) reminded++;
  }
  await auditStandalone(null, "cron.daily", { data: { reminders: rows.length, emailed: reminded, ...hk } });
  return { reminders: rows.length, emailed: reminded, ...hk };
}
