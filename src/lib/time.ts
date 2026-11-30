// Asia/Dhaka helpers for rule evaluation. Dhaka is UTC+6 all year (no DST), which the
// fixed-offset math below relies on. Storage is always UTC.
import { TZDate } from "@date-fns/tz";

export const APP_TZ = "Asia/Dhaka";
const OFFSET_MIN = 6 * 60;

export const addMinutes = (d: Date, m: number) => new Date(d.getTime() + m * 60000);
export const minutesBetween = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / 60000);
export const daysBetween = (a: Date, b: Date) => (b.getTime() - a.getTime()) / 86400000;

/** Dhaka wall-clock parts for an instant. */
export function dhakaParts(d: Date) {
  const t = new TZDate(d.getTime(), APP_TZ);
  return { year: t.getFullYear(), month: t.getMonth() + 1, day: t.getDate(), minuteOfDay: t.getHours() * 60 + t.getMinutes() };
}

/** "YYYY-MM-DD" of the Dhaka calendar day containing d. */
export function dhakaDateKey(d: Date) {
  const p = dhakaParts(d);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

/** UTC instant for a Dhaka date ("YYYY-MM-DD") plus minutes since local midnight. */
export function dhakaToUtc(dateKey: string, minuteOfDay: number) {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 0, minuteOfDay - OFFSET_MIN));
}

/** "HH:MM" or "HH:MM:SS" (Postgres time) -> minutes since midnight. */
export const timeToMinutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

export function isOnStep(d: Date, stepMinutes: number) {
  return d.getUTCSeconds() === 0 && d.getUTCMilliseconds() === 0 && d.getUTCMinutes() % stepMinutes === 0;
}

export function roundUpToStep(d: Date, stepMinutes: number) {
  const stepMs = stepMinutes * 60000;
  return new Date(Math.ceil(d.getTime() / stepMs) * stepMs);
}
