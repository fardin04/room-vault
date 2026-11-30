import "server-only";
import { and, eq, gte, lt } from "drizzle-orm";
import { db } from "@/server/db/client";
import { bookings, rooms, user } from "@/server/db/schema";
import type { SessionUser } from "@/server/auth/session";
import { assertCan } from "@/server/auth/authorize";
import { dhakaParts, timeToMinutes } from "@/lib/time";
import { PURPOSE_LABEL } from "@/lib/validation/booking";

// LOGIC.md §13. Data is small (one campus), so rows are fetched once and every metric is computed in one pass.
// shortcut: in-memory aggregation; move the heavy parts to SQL GROUP BYs if bookings grow past ~100k.

export const RANGES = [7, 30, 90] as const;
export type Range = (typeof RANGES)[number];

const TYPE_LABEL = { classroom: "Classroom", lab: "Lab", seminar_room: "Seminar room" } as const;
const ROLE_LABEL = { student: "Student", club_rep: "Club Rep", teacher: "Teacher", admin: "Admin", super_admin: "Super Admin" } as const;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const HOURS = Array.from({ length: 15 }, (_, i) => 7 + i); // 07:00–21:00 start hours

const countBy = <T,>(items: T[], key: (t: T) => string) => {
  const m = new Map<string, number>();
  for (const i of items) m.set(key(i), (m.get(key(i)) ?? 0) + 1);
  return [...m.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
};

export async function analytics(actor: SessionUser, range: Range) {
  assertCan(actor, "analytics.read");
  const to = new Date();
  const from = new Date(to.getTime() - range * 86400000);
  const [rows, roomRows] = await Promise.all([
    db
      .select({ b: bookings, roomCode: rooms.code, roomType: rooms.type, role: user.role })
      .from(bookings)
      .innerJoin(rooms, eq(rooms.id, bookings.roomId))
      .innerJoin(user, eq(user.id, bookings.userId))
      .where(and(gte(bookings.startAt, from), lt(bookings.startAt, to))),
    db.select().from(rooms).where(and(eq(rooms.isActive, true), eq(rooms.isDemo, false))),
  ]);
  const used = rows.filter((r) => r.b.status === "approved" || r.b.status === "completed");

  // Heatmap: booked minutes per (room, Dhaka hour), and utilisation per room.
  const heat = new Map<string, number[]>(roomRows.map((r) => [r.code, Array(24).fill(0)]));
  const bookedMin = new Map<string, number>();
  for (const { b, roomCode } of used) {
    const cells = heat.get(roomCode);
    if (!cells) continue;
    for (let t = b.startAt.getTime(); t < b.endAt.getTime(); t += 15 * 60000) {
      cells[Math.floor(dhakaParts(new Date(t)).minuteOfDay / 60)] += 15;
    }
    bookedMin.set(roomCode, (bookedMin.get(roomCode) ?? 0) + (b.endAt.getTime() - b.startAt.getTime()) / 60000);
  }
  const utilisation = roomRows
    .map((r) => {
      const open = (timeToMinutes(r.closeTime) - timeToMinutes(r.openTime)) * range;
      return { room: r.code, pct: open ? Math.round(((bookedMin.get(r.code) ?? 0) / open) * 1000) / 10 : 0 };
    })
    .sort((a, b) => b.pct - a.pct);

  const decided = rows.filter((r) => r.b.decidedAt && !r.b.isDirect);
  const approvedLike = decided.filter((r) => ["approved", "completed", "revoked"].includes(r.b.status)).length;
  const rejected = decided.filter((r) => r.b.status === "rejected").length;
  const decisionMins = decided.map((r) => (r.b.decidedAt!.getTime() - r.b.createdAt.getTime()) / 60000).sort((a, b) => a - b);
  const median = decisionMins.length ? decisionMins[Math.floor((decisionMins.length - 1) / 2)] : null;

  const leadBucket = (min: number) => (min < 24 * 60 ? "Under 1 day" : min < 3 * 1440 ? "1–3 days" : min < 7 * 1440 ? "3–7 days" : "Over 7 days");

  return {
    range,
    total: rows.length,
    heatmap: { hours: HOURS, rows: roomRows.map((r) => ({ room: r.code, cells: HOURS.map((h) => heat.get(r.code)![h]) })) },
    utilisation,
    byType: countBy(rows, (r) => TYPE_LABEL[r.roomType]),
    byPurpose: countBy(rows, (r) => PURPOSE_LABEL[r.b.purpose]),
    byRole: countBy(rows, (r) => ROLE_LABEL[r.role]),
    approvalRate: approvedLike + rejected ? Math.round((approvedLike / (approvedLike + rejected)) * 100) : null,
    medianDecisionMin: median === null ? null : Math.round(median),
    cancellationRate: rows.length ? Math.round((rows.filter((r) => r.b.status === "cancelled").length / rows.length) * 100) : null,
    peakHours: HOURS.map((h) => ({ label: `${h}:00`, value: rows.filter((r) => Math.floor(dhakaParts(r.b.startAt).minuteOfDay / 60) === h).length })),
    weekdays: WEEKDAYS.map((d, i) => ({ label: d, value: rows.filter((r) => new Date(r.b.startAt.getTime() + 6 * 3600000).getUTCDay() === i).length })),
    leadTimes: ["Under 1 day", "1–3 days", "3–7 days", "Over 7 days"].map((label) => ({
      label,
      value: rows.filter((r) => leadBucket((r.b.startAt.getTime() - r.b.createdAt.getTime()) / 60000) === label).length,
    })),
  };
}

export type Analytics = Awaited<ReturnType<typeof analytics>>;

const csvCell = (v: unknown) => {
  const s = String(v ?? "");
  // Quote, and neutralise spreadsheet formula injection.
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

/** CSV for one table of the analytics page. */
export function toCsv(a: Analytics, table: string): string | null {
  const rowsFor: Record<string, (string | number | null)[][]> = {
    utilisation: [["Room", "Utilisation %"], ...a.utilisation.map((r) => [r.room, r.pct])],
    heatmap: [["Room", ...a.heatmap.hours.map((h) => `${h}:00`)], ...a.heatmap.rows.map((r) => [r.room, ...r.cells])],
    type: [["Room type", "Bookings"], ...a.byType.map((r) => [r.label, r.value])],
    purpose: [["Purpose", "Bookings"], ...a.byPurpose.map((r) => [r.label, r.value])],
    role: [["Requester role", "Bookings"], ...a.byRole.map((r) => [r.label, r.value])],
    hours: [["Start hour", "Bookings"], ...a.peakHours.map((r) => [r.label, r.value])],
  };
  const rows = rowsFor[table];
  return rows ? rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n" : null;
}
