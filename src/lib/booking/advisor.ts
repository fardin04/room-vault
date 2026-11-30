// Slot advisor (extension): pure ranking of free, allowed times by expected campus presence.
// The presence numbers are SAMPLE data shaped like a PU week (Sun–Thu classes, Friday off, half-day Saturday).
import { dhakaDateKey, dhakaParts, dhakaToUtc } from "@/lib/time";
import { overlaps, type Interval } from "./overlap";

/** Expected share of students on campus (0–100) for 07:00–21:00 starts, Sun–Thu baseline. Index = hour − 7. */
const WEEKDAY = [20, 55, 80, 90, 92, 85, 70, 82, 78, 60, 40, 25, 15, 8, 4];
const SATURDAY = [5, 20, 45, 50, 48, 35, 20, 15, 10, 6, 4, 3, 2, 2, 2];
const FRIDAY = [2, 3, 5, 6, 6, 3, 2, 4, 5, 5, 4, 3, 2, 2, 2];

export const PRESENCE_SOURCE = "Sample campus timetable data";

/** Weekday 0 = Sunday … 6 = Saturday, for a Dhaka "YYYY-MM-DD". */
export const weekdayOf = (dateKey: string) => new Date(`${dateKey}T00:00:00Z`).getUTCDay();

export function presenceAtHour(weekday: number, hour: number) {
  if (hour < 7 || hour > 21) return 1;
  const i = hour - 7;
  if (weekday === 5) return FRIDAY[i];
  if (weekday === 6) return SATURDAY[i];
  // Thursday afternoons thin out before the weekend.
  return weekday === 4 && hour >= 14 ? Math.round(WEEKDAY[i] * 0.75) : WEEKDAY[i];
}

/** Minute-weighted average presence across [start, end) on one Dhaka day. */
export function presenceFor(start: Date, end: Date) {
  const wd = weekdayOf(dhakaDateKey(start));
  const s = dhakaParts(start).minuteOfDay;
  const e = s + Math.round((end.getTime() - start.getTime()) / 60000);
  let sum = 0;
  for (let m = s; m < e; m++) sum += presenceAtHour(wd, Math.floor(m / 60));
  return e > s ? Math.round(sum / (e - s)) : 0;
}

export type AdvisorDay = { dateKey: string; openMin: number; closeMin: number; busy: Interval[] };
export type RankedSlot = { start: Date; end: Date; presence: number };

/**
 * Best free start per day (on `stepMin` steps, inside room hours, not before `earliest`, not the requested slot),
 * then the top `limit` days by presence; ties go to the earlier day.
 */
export function rankSlots(o: { days: AdvisorDay[]; durationMin: number; earliest: Date; exclude: Interval; stepMin?: number; limit?: number }): RankedSlot[] {
  const step = o.stepMin ?? 30;
  const perDay: RankedSlot[] = [];
  for (const d of o.days) {
    let best: RankedSlot | null = null;
    for (let m = d.openMin; m + o.durationMin <= d.closeMin; m += step) {
      const slot = { start: dhakaToUtc(d.dateKey, m), end: dhakaToUtc(d.dateKey, m + o.durationMin) };
      if (slot.start < o.earliest || overlaps(slot, o.exclude) || d.busy.some((b) => overlaps(slot, b))) continue;
      const presence = presenceFor(slot.start, slot.end);
      if (!best || presence > best.presence) best = { ...slot, presence };
    }
    if (best) perDay.push(best);
  }
  return perDay.sort((a, b) => b.presence - a.presence || a.start.getTime() - b.start.getTime()).slice(0, o.limit ?? 3);
}
