import { minuteOfDay } from "@/lib/format";
import type { TimelineBlock } from "./day-timeline";

export type BlockDto = { start: string; end: string; status: "pending" | "approved"; label: string };

/** API blocks (ISO, UTC) → timeline blocks (minutes since Dhaka midnight), clipped to the day. */
export function toTimelineBlocks(blocks: BlockDto[], dayStartIso?: string): TimelineBlock[] {
  return blocks.map((b) => {
    const s = dayStartIso && b.start < dayStartIso ? 0 : minuteOfDay(b.start);
    const e = minuteOfDay(b.end) || 24 * 60; // ends exactly at midnight
    return { start: s, end: e < s ? 24 * 60 : e, status: b.status, label: b.label };
  });
}

export const hhmmToMinutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};
