// Smart alternatives, same room (LOGIC.md §5.5 step 1). Pure: the server feeds it the day's active bookings.
import { addMinutes, roundUpToStep } from "@/lib/time";

export type Slot = { start: Date; end: Date };

/** Merge overlapping/touching busy intervals, sorted by start. */
export function mergeBusy(busy: Slot[]): Slot[] {
  const sorted = [...busy].sort((a, b) => +a.start - +b.start);
  const out: Slot[] = [];
  for (const b of sorted) {
    const last = out[out.length - 1];
    if (last && b.start <= last.end) {
      if (b.end > last.end) last.end = b.end;
    } else out.push({ start: b.start, end: b.end });
  }
  return out;
}

/** Free gaps inside [open, close) not covered by busy intervals. */
export function freeGaps(open: Date, close: Date, busy: Slot[]): Slot[] {
  const gaps: Slot[] = [];
  let cursor = open;
  for (const b of mergeBusy(busy)) {
    if (b.end <= open || b.start >= close) continue;
    if (b.start > cursor) gaps.push({ start: cursor, end: b.start < close ? b.start : close });
    if (b.end > cursor) cursor = b.end;
  }
  if (cursor < close) gaps.push({ start: cursor, end: close });
  return gaps;
}

/**
 * Up to `limit` free slots of the requested length in one room's open window, starting no earlier than
 * `earliest` (the lead-time limit), ordered by closeness to the requested start. One slot per free gap,
 * placed as near the requested start as the gap allows.
 */
export function sameRoomSlots(opts: {
  open: Date;
  close: Date;
  busy: Slot[];
  requested: Slot;
  earliest: Date;
  stepMinutes: number;
  limit?: number;
}): Slot[] {
  const durMs = +opts.requested.end - +opts.requested.start;
  const candidates: Slot[] = [];
  for (const g of freeGaps(opts.open, opts.close, opts.busy)) {
    const lo = roundUpToStep(new Date(Math.max(+g.start, +opts.earliest)), opts.stepMinutes);
    const hi = new Date(+g.end - durMs);
    if (lo > hi) continue;
    // Closest step-aligned start to the requested one, clamped into [lo, hi].
    let s = new Date(Math.min(Math.max(+opts.requested.start, +lo), +hi));
    s = roundUpToStep(s, opts.stepMinutes);
    if (s > hi) s = new Date(+s - opts.stepMinutes * 60000);
    if (s < lo) continue;
    if (+s === +opts.requested.start) continue; // that is the slot that failed
    candidates.push({ start: s, end: addMinutes(s, durMs / 60000) });
  }
  return candidates
    .sort((a, b) => Math.abs(+a.start - +opts.requested.start) - Math.abs(+b.start - +opts.requested.start))
    .slice(0, opts.limit ?? 3);
}
