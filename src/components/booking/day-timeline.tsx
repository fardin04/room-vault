import { AlertTriangle, Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDuration, minuteLabel } from "@/lib/format";
import { RoomPlate } from "@/components/ui/room-plate";

/** All positions are minutes since local midnight (Asia/Dhaka). */
export type TimelineBlock = { start: number; end: number; status: "approved" | "pending"; label?: string };
export type TimelineRow = { id: string; code: string; blocks: TimelineBlock[] };
export type TimelineSelection = {
  start: number;
  end: number;
  conflicts?: { start: number; end: number; text: string }[];
};

type Props = {
  rows: TimelineRow[];
  open?: number;
  close?: number;
  now?: number;
  selection?: TimelineSelection;
  blockedUntil?: number;
  blockedText?: string;
  showRowHeaders?: boolean;
  className?: string;
  trackProps?: (rowId: string) => React.HTMLAttributes<HTMLDivElement>;
};

export function DayTimeline({
  rows,
  open = 7 * 60,
  close = 22 * 60,
  now,
  selection,
  blockedUntil,
  blockedText,
  showRowHeaders = true,
  className,
  trackProps,
}: Props) {
  const total = close - open;
  const at = (v: number) => `${((v - open) / total) * 100}%`;
  const span = (a: number, b: number) => ({ left: at(a), width: `${((b - a) / total) * 100}%` });

  const hours: number[] = [];
  for (let m = Math.ceil(open / 60) * 60; m <= close; m += 60) hours.push(m);
  const quarters: number[] = [];
  for (let m = open + 15; m < close; m += 15) if (m % 60) quarters.push(m);
  const showNow = now !== undefined && now > open && now < close;
  const hasConflict = Boolean(selection?.conflicts?.length);

  return (
    <div className={cn("overflow-x-auto", className)}>
      <div className="min-w-[720px]">
        <div className="flex">
          {showRowHeaders ? <div className="w-28 shrink-0" /> : null}
          <div className="relative h-5 flex-1">
            {hours.map((h, i) => (
              <span
                key={h}
                className={cn(
                  "absolute font-mono text-xs leading-4 text-fg-3",
                  i === 0 ? "" : i === hours.length - 1 ? "-translate-x-full" : "-translate-x-1/2",
                )}
                style={{ left: at(h) }}
              >
                {minuteLabel(h)}
              </span>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          {rows.map((row, i) => (
            <div key={row.id} className="flex items-center">
              {showRowHeaders ? (
                <div className="w-28 shrink-0 pr-3">
                  <RoomPlate code={row.code} />
                </div>
              ) : null}
              <div
                className="relative h-14 flex-1 overflow-hidden rounded-control border border-hairline bg-surface"
                {...trackProps?.(row.id)}
              >
                {quarters.map((q) => (
                  <span key={q} className="absolute inset-y-0 w-px bg-hairline" style={{ left: at(q) }} />
                ))}
                {hours.map((h) => (
                  <span key={h} className="absolute inset-y-0 w-px bg-hairline-strong" style={{ left: at(h) }} />
                ))}

                {i === 0 && blockedUntil !== undefined && blockedUntil > open ? (
                  <div
                    className="pattern-dotted absolute inset-y-0 left-0 flex items-end p-1.5"
                    style={{ width: at(Math.min(blockedUntil, close)) }}
                  >
                    {blockedText ? (
                      <span className="inline-flex items-center gap-1 truncate rounded-plate bg-surface/80 px-1 text-xs text-fg-2">
                        <Lock className="size-3" aria-hidden />
                        {blockedText}
                      </span>
                    ) : null}
                  </div>
                ) : null}

                {row.blocks.map((b, j) => (
                  <div
                    key={j}
                    className={cn(
                      "absolute inset-y-1 overflow-hidden rounded-[6px] px-2 py-1",
                      b.status === "approved" ? "border-l-2 border-approved bg-approved/15" : "pattern-hatch",
                    )}
                    style={span(b.start, b.end)}
                  >
                    <span
                      className={cn(
                        "block truncate text-xs font-medium",
                        b.status === "approved" ? "text-approved" : "text-pending",
                      )}
                    >
                      {b.status === "approved" ? `Booked${b.label ? ` · ${b.label}` : ""}` : "Pending"}
                    </span>
                  </div>
                ))}

                {i === 0 && selection ? (
                  <>
                    <div
                      className={cn(
                        "absolute inset-y-1 rounded-[6px] border-2 px-2 py-1",
                        hasConflict ? "border-conflict" : "border-accent bg-accent-soft",
                      )}
                      style={span(selection.start, selection.end)}
                    >
                      <span className="block truncate text-xs font-medium text-fg">
                        Your request · {formatDuration(selection.end - selection.start)}
                      </span>
                    </div>
                    {selection.conflicts?.map((c, k) => (
                      <div key={k} className="pattern-conflict absolute inset-y-1" style={span(c.start, c.end)} aria-hidden />
                    ))}
                  </>
                ) : null}

                {showNow ? (
                  <>
                    <span className="absolute inset-y-0 w-px bg-fg" style={{ left: at(now) }} aria-hidden />
                    {i === 0 ? (
                      <span
                        className="absolute top-0 -translate-x-1/2 rounded-b-[4px] bg-fg px-1 font-mono text-[11px] leading-4 text-bg"
                        style={{ left: at(now) }}
                      >
                        {minuteLabel(now, false)}
                      </span>
                    ) : null}
                  </>
                ) : null}
              </div>
            </div>
          ))}
        </div>

        {hasConflict ? (
          <ul className="mt-3 flex flex-col gap-1">
            {selection!.conflicts!.map((c, k) => (
              <li key={k} className="inline-flex items-center gap-1.5 text-[13px] text-conflict">
                <AlertTriangle className="size-4" aria-hidden />
                {c.text}
              </li>
            ))}
          </ul>
        ) : null}

        <ul className="sr-only">
          {rows.flatMap((row) =>
            row.blocks.map((b, j) => (
              <li key={`${row.id}-${j}`}>
                {row.code}: {b.status === "approved" ? "Booked" : "Pending"} {minuteLabel(b.start, false)} to{" "}
                {minuteLabel(b.end, false)}
              </li>
            )),
          )}
        </ul>
      </div>
    </div>
  );
}
