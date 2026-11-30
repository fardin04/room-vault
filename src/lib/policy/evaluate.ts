// Pure policy engine (LOGIC.md §4). Same code runs in the browser (live checks) and on the server (enforcement).
import type { Role } from "@/lib/rbac/permissions";
import { addMinutes, dhakaDateKey, dhakaParts, dhakaToUtc, minutesBetween, roundUpToStep, timeToMinutes } from "@/lib/time";
import type { Policy, RoomType } from "./config";

export type ViolationCode =
  | "VALIDATION"
  | "LEAD_TIME"
  | "MAX_DURATION"
  | "MIN_DURATION"
  | "OUTSIDE_HOURS"
  | "HORIZON"
  | "CAPACITY"
  | "ROOM_TYPE_NOT_ALLOWED"
  | "QUOTA_EXCEEDED"
  | "RESCHEDULE_CUTOFF"
  | "REVOKE_CUTOFF"
  | "IN_PAST"
  | "ACCOUNT_SUSPENDED";

export type Violation = { code: ViolationCode; message: string; earliestAllowedStart?: string };

export type PolicyRoom = { type: RoomType; capacity: number; openTime: string; closeTime: string };
export type PolicyContext = {
  input: { start: Date; end: Date; attendees: number };
  room: PolicyRoom;
  actor: { role: Role; status: string };
  policy: Policy;
  now: Date;
  /** Active bookings already held (pending + upcoming approved; a series counts once), excluding the one being moved. */
  activeCount: number;
  /** Admin direct bookings skip lead time, quota and room-type rules, never the rest. */
  direct?: boolean;
};

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
export function humanMinutes(min: number) {
  if (min % (24 * 60) === 0) return plural(min / (24 * 60), "day");
  if (min % 60 === 0) return plural(min / 60, "hour");
  return plural(min, "minute");
}

export const leadTierFor = (policy: Policy, durationMin: number) => policy.leadTimes.find((t) => durationMin <= t.maxDurationMin);

/** True when [start, end) sits inside the room's hours on one Dhaka day (no crossing midnight). */
export function fitsOperatingHours(start: Date, end: Date, room: PolicyRoom) {
  const s = dhakaParts(start).minuteOfDay;
  const e = dhakaParts(end).minuteOfDay;
  return dhakaDateKey(start) === dhakaDateKey(end) && s >= timeToMinutes(room.openTime) && e <= timeToMinutes(room.closeTime) && e > s;
}

const onStep = (d: Date, step: number) => d.getTime() % (step * 60000) === 0;

/**
 * Earliest start, at or after `from`, that satisfies the lead time for this duration and fits a whole booking of
 * `durationMin` inside the room's hours. Looks ahead at most `horizonDays`.
 */
export function earliestValidStart(policy: Policy, room: PolicyRoom, durationMin: number, now: Date, from?: Date): Date | null {
  const tier = leadTierFor(policy, durationMin);
  if (!tier) return null;
  let t = roundUpToStep(addMinutes(now, tier.minLeadMin), policy.stepMinutes);
  if (from && from > t) t = roundUpToStep(from, policy.stepMinutes);
  const open = timeToMinutes(room.openTime);
  const close = timeToMinutes(room.closeTime);
  if (close - open < durationMin) return null;
  for (let i = 0; i <= policy.horizonDays + 1; i++) {
    const key = dhakaDateKey(t);
    const m = dhakaParts(t).minuteOfDay;
    if (m < open) t = dhakaToUtc(key, open);
    if (dhakaParts(t).minuteOfDay + durationMin <= close && dhakaDateKey(t) === key) return t;
    t = dhakaToUtc(dhakaDateKey(addMinutes(dhakaToUtc(key, 0), 36 * 60)), open); // next day's opening
  }
  return null;
}

export function leadTimeMessage(durationMin: number, minLeadMin: number) {
  const kind = durationMin <= 60 ? "Short bookings" : durationMin <= 4 * 60 ? "Bookings up to 4 hours" : "Bookings over 4 hours";
  return `Too soon for a ${humanMinutes(durationMin)} booking. ${kind} need at least ${humanMinutes(minLeadMin)}' notice so staff can review them.`;
}

export function evaluatePolicy(ctx: PolicyContext): Violation[] {
  const { input, room, actor, policy, now, activeCount, direct } = ctx;
  const v: Violation[] = [];
  const dur = minutesBetween(input.start, input.end);

  if (actor.status !== "active") v.push({ code: "ACCOUNT_SUSPENDED", message: "This account is suspended and cannot book rooms." });
  if (!onStep(input.start, policy.stepMinutes) || !onStep(input.end, policy.stepMinutes))
    v.push({ code: "VALIDATION", message: `Times must be in ${policy.stepMinutes}-minute steps.` });
  if (input.start <= now) v.push({ code: "IN_PAST", message: "That start time has already passed." });
  if (dur < policy.minDurationMin) v.push({ code: "MIN_DURATION", message: `The shortest booking is ${humanMinutes(policy.minDurationMin)}.` });
  if (dur > policy.maxDurationMin) v.push({ code: "MAX_DURATION", message: `Bookings cannot be longer than ${humanMinutes(policy.maxDurationMin)}.` });
  if (dur > 0 && !fitsOperatingHours(input.start, input.end, room))
    v.push({ code: "OUTSIDE_HOURS", message: `This room is open ${room.openTime.slice(0, 5)}–${room.closeTime.slice(0, 5)}, and a booking cannot cross midnight.` });
  if (minutesBetween(now, input.start) > policy.horizonDays * 24 * 60)
    v.push({ code: "HORIZON", message: `You can book up to ${policy.horizonDays} days ahead.` });
  if (input.attendees > room.capacity)
    v.push({ code: "CAPACITY", message: `This room fits ${room.capacity} people. Choose a larger room or reduce attendees.` });

  if (!direct) {
    if (!policy.roleRoomTypes[actor.role].includes(room.type))
      v.push({ code: "ROOM_TYPE_NOT_ALLOWED", message: "Your role cannot book this type of room." });
    if (activeCount >= policy.quotas[actor.role])
      v.push({ code: "QUOTA_EXCEEDED", message: `You already have ${activeCount} active bookings, the limit for your role.` });
    const tier = leadTierFor(policy, dur);
    if (tier && dur >= policy.minDurationMin && input.start > now && minutesBetween(now, input.start) < tier.minLeadMin) {
      const earliest = earliestValidStart(policy, room, dur, now);
      v.push({ code: "LEAD_TIME", message: leadTimeMessage(dur, tier.minLeadMin), earliestAllowedStart: earliest?.toISOString() });
    }
  }
  return v;
}

/** User reschedule cut-off for the ORIGINAL booking (LOGIC.md §7). Null when still allowed. */
export function rescheduleCutoffViolation(policy: Policy, original: { start: Date; end: Date }, now: Date): Violation | null {
  const dur = minutesBetween(original.start, original.end);
  const tier = policy.rescheduleCutoffs.find((t) => dur <= t.maxDurationMin);
  if (!tier || minutesBetween(now, original.start) >= tier.cutoffMin) return null;
  return {
    code: "RESCHEDULE_CUTOFF",
    message: `A ${humanMinutes(dur)} booking can be moved until ${humanMinutes(tier.cutoffMin)} before it starts.`,
  };
}
