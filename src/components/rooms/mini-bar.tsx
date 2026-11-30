import { cn } from "@/lib/utils";
import type { TimelineBlock } from "@/components/booking/day-timeline";

/** 8px day strip using the same patterns as the timeline. Decorative: the room page has the full detail. */
export function MiniBar({ blocks, open = 7 * 60, close = 22 * 60, highlight }: { blocks: TimelineBlock[]; open?: number; close?: number; highlight?: { start: number; end: number } }) {
  const total = close - open;
  const pos = (a: number, b: number) => ({ left: `${((Math.max(a, open) - open) / total) * 100}%`, width: `${((Math.min(b, close) - Math.max(a, open)) / total) * 100}%` });
  return (
    <div className="relative h-2 w-full min-w-24 overflow-hidden rounded-full bg-raised" aria-hidden>
      {blocks
        .filter((b) => b.end > open && b.start < close)
        .map((b, i) => (
          <span key={i} className={cn("absolute inset-y-0", b.status === "approved" ? "bg-approved/60" : "pattern-hatch")} style={pos(b.start, b.end)} />
        ))}
      {highlight ? <span className="absolute inset-y-0 rounded-full border border-accent" style={pos(highlight.start, highlight.end)} /> : null}
    </div>
  );
}
