import "server-only";
import type { SessionUser } from "@/server/auth/session";
import { assertCan } from "@/server/auth/authorize";
import { auditStandalone } from "@/server/audit/audit";
import { NotFoundError, ValidationError } from "@/server/errors";
import { adminBookingRepo } from "@/server/db/repos/admin-booking.repo";
import { bookingRepo } from "@/server/db/repos/booking.repo";
import { roomRepo } from "@/server/db/repos/room.repo";
import { enforceRateLimit } from "@/server/security/rate-limit";
import { generateText } from "@/server/ai/gemini";
import { getPolicy } from "./settings.service";
import { earliestValidStart } from "@/lib/policy/evaluate";
import { PRESENCE_SOURCE, presenceFor, rankSlots, type AdvisorDay } from "@/lib/booking/advisor";
import { addMinutes, dhakaDateKey, dhakaToUtc, minutesBetween, timeToMinutes } from "@/lib/time";
import { formatDate, formatRange } from "@/lib/format";
import { PURPOSE_LABEL } from "@/lib/validation/booking";

const LOOKAHEAD_DAYS = 14;

export type AdvisorSlot = { start: string; end: string; presence: number };
export type Advice = { requested: AdvisorSlot; suggestions: AdvisorSlot[]; advice: string; source: "ai" | "template"; dataSource: string };

const SYSTEM = [
  "You help a university room-booking administrator decide whether a requested time suits an event.",
  "Write 3 to 5 short sentences of plain text. No markdown, no lists, no greeting, no sign-off.",
  "Say whether the requested time is likely to reach many students, compare it with the alternative times using the expected presence percentages, and recommend one.",
  "Mention only the times you are given. The percentages are sample estimates, so call them expected.",
].join(" ");

const label = (s: { start: Date; end: Date }) => `${formatDate(s.start)}, ${formatRange(s.start, s.end)}`;

function template(requested: { start: Date; end: Date; presence: number }, best: { start: Date; end: Date; presence: number }[]) {
  const head = `The requested time (${label(requested)}) has about ${requested.presence}% of students expected on campus.`;
  if (!best.length) return `${head} No free, allowed alternative was found in the next ${LOOKAHEAD_DAYS} days for this room and length.`;
  const top = best[0];
  if (top.presence <= requested.presence) return `${head} It is already among the best free times for this room in the next ${LOOKAHEAD_DAYS} days.`;
  return `${head} ${label(top)} is free and expects about ${top.presence}%, so it should reach more students.${best[1] ? ` ${label(best[1])} (${best[1].presence}%) is another option.` : ""}`;
}

/** On-demand advice for one request: free, policy-valid alternatives ranked by expected campus presence. */
export async function adviseRequest(actor: SessionUser, bookingId: string, meta: { ip: string }): Promise<Advice> {
  assertCan(actor, "booking.approve");
  await enforceRateLimit("aiAdvisor", actor.id, { ip: meta.ip, path: "/admin/ai" });
  const r = await adminBookingRepo.getRequest(bookingId);
  if (!r) throw new NotFoundError();
  const b = r.booking;
  if (!["pending", "approved"].includes(b.status) || b.endAt <= new Date()) {
    throw new ValidationError({ form: ["Advice is only available for upcoming pending or approved requests."] });
  }
  const room = await roomRepo.getById(b.roomId);
  if (!room) throw new NotFoundError();

  const now = new Date();
  const policy = await getPolicy();
  const durationMin = minutesBetween(b.startAt, b.endAt);
  const earliest = earliestValidStart(policy, room, durationMin, now) ?? now;
  // Look from 3 days before the requested date (never before the earliest allowed start), so advice stays nearby.
  const nearby = addMinutes(b.startAt, -3 * 24 * 60);
  const firstDay = dhakaDateKey(nearby > earliest ? nearby : earliest);
  const lastAllowed = addMinutes(now, policy.horizonDays * 24 * 60);
  const dateKeys: string[] = [];
  for (let i = 0; i < LOOKAHEAD_DAYS; i++) {
    const start = dhakaToUtc(firstDay, i * 24 * 60);
    if (start > lastAllowed) break;
    dateKeys.push(dhakaDateKey(start));
  }
  const from = dhakaToUtc(dateKeys[0] ?? firstDay, 0);
  const to = dhakaToUtc(dateKeys.at(-1) ?? firstDay, 24 * 60);
  const blocks = (await bookingRepo.blocks([room.id], from, to)).filter((x) => x.id !== b.id);
  const days: AdvisorDay[] = dateKeys.map((dateKey) => ({
    dateKey,
    openMin: timeToMinutes(room.openTime),
    closeMin: timeToMinutes(room.closeTime),
    busy: blocks.filter((x) => dhakaDateKey(x.startAt) === dateKey).map((x) => ({ start: x.startAt, end: x.endAt })),
  }));

  const requested = { start: b.startAt, end: b.endAt, presence: presenceFor(b.startAt, b.endAt) };
  const best = rankSlots({ days, durationMin, earliest, exclude: requested, stepMin: Math.max(policy.stepMinutes, 30) }).filter((s) => s.end <= lastAllowed);

  // Anonymous facts only: no names, emails, IDs, titles or descriptions leave the server (free-tier data use).
  const facts = [
    `Room type: ${room.type.replace("_", " ")}, ${room.capacity} seats. Expected attendees: ${b.attendees}. Purpose: ${PURPOSE_LABEL[b.purpose]}.`,
    `Requested: ${label(requested)}, expected presence ${requested.presence}%.`,
    best.length ? `Free alternatives in the same room: ${best.map((s) => `${label(s)} (${s.presence}%)`).join("; ")}.` : `No free alternatives found in the next ${LOOKAHEAD_DAYS} days.`,
    "Campus pattern: classes Sunday to Thursday, Friday is the weekend, Saturday is a half day.",
  ].join("\n");
  const ai = await generateText(SYSTEM, facts);
  const advice = ai ?? template(requested, best);

  await auditStandalone({ id: actor.id, role: actor.role }, "ai.advice", { targetType: "booking", targetId: b.id, data: { source: ai ? "ai" : "template", suggestions: best.length }, ip: meta.ip });

  const iso = (s: { start: Date; end: Date; presence: number }) => ({ start: s.start.toISOString(), end: s.end.toISOString(), presence: s.presence });
  return { requested: iso(requested), suggestions: best.map(iso), advice, source: ai ? "ai" : "template", dataSource: PRESENCE_SOURCE };
}
