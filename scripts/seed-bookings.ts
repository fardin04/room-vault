// Seed part 3 (LOGIC.md §15): 24 bookings relative to "now" with status history and audit entries.
// 9 approved (incl. a 4-week series), 6 pending (2 short-notice), 3 rejected, 2 cancelled, 1 revoked, 3 completed.
// Includes an approved CR-401 booking tomorrow 2:00–4:00 PM for the overlap demo. Skipped if bookings exist.
import { randomInt, randomUUID } from "node:crypto";

type Status = "pending" | "approved" | "rejected" | "cancelled" | "revoked" | "completed";
type Purpose = "class" | "makeup_class" | "lab_session" | "club_event" | "workshop" | "seminar" | "meeting" | "study_group" | "exam";
type Plan = { room: string; day: number | "soon2" | "soon3"; from: string; to: string; who: string; status: Status; purpose: Purpose; title: string; attendees: number; note?: string; series?: string };

const P = (room: string, day: Plan["day"], from: string, to: string, who: string, status: Status, purpose: Purpose, title: string, attendees: number, note?: string, series?: string): Plan => ({ room, day, from, to, who, status, purpose, title, attendees, note, series });

const rep = "rep.cyber@student.presidency.edu.bd";
const robo = "rep.robotics@student.presidency.edu.bd";
const karim = "t.karim@pu.edu.bd";
const ayesha = "student.ayesha@student.presidency.edu.bd";
const tanvir = "student.tanvir@student.presidency.edu.bd";

const PLANS: Plan[] = [
  // approved (5 + a 4-week series)
  P("CR-401", 1, "14:00", "16:00", rep, "approved", "club_event", "Cyber Security Club: CTF practice", 45),
  P("LAB-1", 1, "09:00", "11:00", karim, "approved", "lab_session", "CSE 341 lab, section 2", 38),
  P("SR-A", 3, "10:00", "13:00", karim, "approved", "seminar", "Research methods seminar", 90),
  P("CR-302", 2, "11:00", "12:00", ayesha, "approved", "study_group", "Discrete maths study group", 12),
  P("CR-501", 4, "15:00", "17:00", rep, "approved", "workshop", "Intro to web security workshop", 70),
  ...[2, 9, 16, 23].map((d) => P("LAB-NET", d, "18:00", "20:00", rep, "approved", "club_event", "Cyber club weekly lab night", 25, undefined, "cyber-weekly")),
  // pending (2 short-notice)
  P("CR-402", "soon2", "", "", tanvir, "pending", "meeting", "Group project meeting", 6),
  P("LAB-2", "soon3", "", "", ayesha, "pending", "lab_session", "Extra practice, Data Structures", 20),
  P("SR-B", 5, "14:00", "16:00", robo, "pending", "club_event", "Robotics Club recruitment session", 60),
  P("CR-301", 6, "10:00", "11:30", karim, "pending", "makeup_class", "CSE 220 make-up class", 35),
  P("AUD-1", 8, "09:00", "17:00", karim, "pending", "seminar", "Department research day", 180),
  P("CR-401", 3, "16:00", "17:00", tanvir, "pending", "study_group", "Calculus revision", 10),
  // rejected
  P("LAB-1", 2, "13:00", "15:00", tanvir, "rejected", "study_group", "Gaming tournament prep", 30, "Labs are for course work. Please use a classroom instead."),
  P("SR-A", 1, "10:00", "12:00", ayesha, "rejected", "meeting", "Batch meeting", 40, "Seminar rooms are reserved for events. CR-402 is free at this time."),
  P("CR-302", 4, "09:00", "10:00", robo, "rejected", "meeting", "Committee meeting", 8, "Room needed for a scheduled class. Try 11:00."),
  // cancelled
  P("CR-501", 2, "10:00", "11:00", ayesha, "cancelled", "study_group", "Physics study group", 15, "Exam date moved, no longer needed"),
  P("LAB-EEE", 3, "14:00", "16:00", robo, "cancelled", "workshop", "Arduino basics workshop", 25, "Event postponed by the club"),
  // revoked
  P("CR-402", 5, "09:00", "10:00", rep, "revoked", "meeting", "Club executive meeting", 10, "Room needed for a make-up exam set by the department."),
  // completed (past)
  P("CR-401", -2, "10:00", "12:00", karim, "completed", "class", "CSE 220 lecture", 55),
  P("LAB-1", -3, "14:00", "16:00", rep, "completed", "workshop", "Linux command line workshop", 35),
  P("SR-B", -1, "15:00", "17:00", ayesha, "completed", "club_event", "Debate practice round", 30),
];

const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const code = () => `RV-${Array.from({ length: 5 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("")}`;

export async function seedBookings() {
  const { db } = await import("../src/server/db/client");
  const { bookings, bookingEvents, rooms, user } = await import("../src/server/db/schema");
  const { audit } = await import("../src/server/audit/audit");
  const { dhakaDateKey, dhakaParts, dhakaToUtc } = await import("../src/lib/time");

  const [{ n }] = (await db.execute<{ n: number }>("select count(*)::int as n from bookings")).rows as { n: number }[];
  if (n > 0) {
    console.log("Seed part 3 skipped: bookings already exist.");
    return;
  }
  const roomRows = await db.select({ id: rooms.id, code: rooms.code }).from(rooms);
  const userRows = await db.select({ id: user.id, email: user.email, role: user.role }).from(user);
  const roomId = (c: string) => roomRows.find((r) => r.code === c)?.id;
  const who = (e: string) => userRows.find((u) => u.email === e);
  const admin = who("admin.rahim@pu.edu.bd");
  if (!admin || !who(rep)) {
    console.log("Seed part 3 skipped: run part 2 (users) first.");
    return;
  }

  const now = new Date();
  const today = dhakaDateKey(now);
  const dayKey = (offset: number) => dhakaDateKey(new Date(dhakaToUtc(today, 12 * 60).getTime() + offset * 86400000));
  const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  /** A 1-hour slot starting ~h hours from now, inside 07:00–21:00 (rolls to tomorrow morning at night). */
  function soon(h: number) {
    let t = new Date(Math.ceil((now.getTime() + h * 3600000) / 900000) * 900000);
    const m = dhakaParts(t).minuteOfDay;
    if (m < 7 * 60) t = dhakaToUtc(dhakaDateKey(t), 7 * 60 + (h - 2) * 60);
    if (m > 21 * 60) t = dhakaToUtc(dayKey(1), 7 * 60 + (h - 2) * 60);
    return { start: t, end: new Date(t.getTime() + 3600000) };
  }

  const seriesIds = new Map<string, string>();
  let created = 0;
  for (const p of PLANS) {
    const requester = who(p.who);
    const rid = roomId(p.room);
    if (!requester || !rid) continue;
    const { start, end } =
      typeof p.day === "number"
        ? { start: dhakaToUtc(dayKey(p.day), toMin(p.from)), end: dhakaToUtc(dayKey(p.day), toMin(p.to)) }
        : soon(p.day === "soon2" ? 2 : 3);
    const decided = ["approved", "rejected", "revoked", "completed"].includes(p.status);
    const seriesId = p.series ? (seriesIds.get(p.series) ?? seriesIds.set(p.series, randomUUID()).get(p.series)!) : null;
    const actor = { id: requester.id, role: requester.role };
    const staff = { id: admin.id, role: admin.role };

    await db.transaction(async (tx) => {
      const [b] = await tx
        .insert(bookings)
        .values({
          code: code(),
          roomId: rid,
          userId: requester.id,
          title: p.title,
          purpose: p.purpose,
          attendees: p.attendees,
          startAt: start,
          endAt: end,
          status: p.status,
          seriesId,
          decidedBy: decided ? admin.id : null,
          decidedAt: decided ? now : null,
          decisionNote: p.status === "rejected" ? p.note : null,
          cancelReason: p.status === "cancelled" ? p.note : null,
          revokeReason: p.status === "revoked" ? p.note : null,
        })
        .returning();
      const ev = (actorId: string | null, from: Status | null, to: Status, note?: string) =>
        tx.insert(bookingEvents).values({ bookingId: b.id, actorId, fromStatus: from, toStatus: to, note: note ?? null });
      await ev(requester.id, null, "pending");
      await audit(tx, actor, "booking.create", { targetType: "booking", targetId: b.id, data: { roomId: rid, seed: true } });
      if (p.status === "approved" || p.status === "revoked" || p.status === "completed") {
        await ev(admin.id, "pending", "approved");
        await audit(tx, staff, "booking.approve", { targetType: "booking", targetId: b.id, data: { seed: true } });
      }
      if (p.status === "rejected") {
        await ev(admin.id, "pending", "rejected", p.note);
        await audit(tx, staff, "booking.reject", { targetType: "booking", targetId: b.id, data: { seed: true } });
      }
      if (p.status === "cancelled") {
        await ev(requester.id, "pending", "cancelled", p.note);
        await audit(tx, actor, "booking.cancel", { targetType: "booking", targetId: b.id, data: { seed: true } });
      }
      if (p.status === "revoked") {
        await ev(admin.id, "approved", "revoked", p.note);
        await audit(tx, staff, "booking.revoke", { targetType: "booking", targetId: b.id, data: { seed: true } });
      }
      if (p.status === "completed") await ev(null, "approved", "completed");
    });
    created++;
  }
  console.log(`Seed part 3: ${created} bookings with history and audit entries.`);
}
