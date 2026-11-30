// Shared by the browser (timeline) and the server (pre-check). Half-open intervals [start, end).
export type Interval = { start: Date; end: Date };

export function overlaps(a: Interval, b: Interval): boolean {
  return a.start < b.end && b.start < a.end;
}

export function overlapMinutes(a: Interval, b: Interval): number {
  const ms = Math.min(+a.end, +b.end) - Math.max(+a.start, +b.start);
  return Math.max(0, Math.round(ms / 60000));
}
