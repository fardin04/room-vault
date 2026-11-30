import { format } from "date-fns";
import { TZDate } from "@date-fns/tz";

export const APP_TZ = "Asia/Dhaka";

const inTz = (d: Date | string) => new TZDate(new Date(d).getTime(), APP_TZ);

/** "2:00 PM" */
export const formatTime = (d: Date | string) => format(inTz(d), "h:mm a");
/** "Wed, 3 Dec 2026" */
export const formatDate = (d: Date | string) => format(inTz(d), "EEE, d MMM yyyy");
/** "1h 30m", "45m", "2h" */
export function formatDuration(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m}m`;
  return m ? `${h}h ${m}m` : `${h}h`;
}
/** "2:00 PM – 4:00 PM (2h)" */
export function formatRange(start: Date | string, end: Date | string, withDuration = true) {
  const mins = Math.round((+new Date(end) - +new Date(start)) / 60000);
  const range = `${formatTime(start)} – ${formatTime(end)}`;
  return withDuration ? `${range} (${formatDuration(mins)})` : range;
}
/** Minutes since local midnight -> "2 PM" or "2:30 PM" */
export function minuteLabel(min: number, short = true) {
  const h24 = Math.floor(min / 60);
  const m = min % 60;
  const h = h24 % 12 || 12;
  const ap = h24 < 12 ? "AM" : "PM";
  return short && m === 0 ? `${h} ${ap}` : `${h}:${String(m).padStart(2, "0")} ${ap}`;
}
/** Minutes since Dhaka midnight for a Date. */
export function minuteOfDay(d: Date | string) {
  const t = inTz(d);
  return t.getHours() * 60 + t.getMinutes();
}
