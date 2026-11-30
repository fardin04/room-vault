"use client";

import Link from "next/link";
import { AlertTriangle, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { RoomPlate } from "@/components/ui/room-plate";
import { formatDate, formatRange, formatTime } from "@/lib/format";

export type ViolationDto = { code: string; message: string; earliestAllowedStart?: string };
export type ConflictDto = { start: string; end: string; status: string; label: string; overlapMinutes: number };
export type AlternativesDto = {
  sameRoomFreeSlots: { start: string; end: string }[];
  similarRoomsSameTime: { id: string; code: string; name: string; type: string; capacity: number }[];
};

const RULE_TITLE: Record<string, string> = {
  LEAD_TIME: "Too soon for this length",
  MAX_DURATION: "Longer than 12 hours",
  MIN_DURATION: "Shorter than 30 minutes",
  OUTSIDE_HOURS: "Outside opening hours",
  HORIZON: "Too far ahead",
  CAPACITY: "Too many people for this room",
  ROOM_TYPE_NOT_ALLOWED: "Not available for your role",
  QUOTA_EXCEEDED: "Booking limit reached",
  RESCHEDULE_CUTOFF: "Too late to move this booking",
  IN_PAST: "Start time has passed",
  VALIDATION: "Times must be in 15-minute steps",
  ACCOUNT_SUSPENDED: "Account suspended",
};

/** The policy popup (LOGIC.md §4.5): rule in plain words + the computed earliest valid start. */
export function PolicyDialog({
  violation,
  open,
  onOpenChange,
  onUseEarliest,
}: {
  violation: ViolationDto | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onUseEarliest: (iso: string) => void;
}) {
  if (!violation) return null;
  const at = violation.earliestAllowedStart;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <Lock className="mb-3 size-5 text-fg-3" strokeWidth={1.5} aria-hidden />
        <DialogTitle>{RULE_TITLE[violation.code] ?? "Booking rule"}</DialogTitle>
        <DialogDescription>{violation.message}</DialogDescription>
        {at ? (
          <p className="mt-4 text-sm">
            Earliest start for this length: <span className="font-mono font-medium">{formatDate(at)}, {formatTime(at)}</span>
          </p>
        ) : null}
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Change time
          </Button>
          {at ? (
            <Button
              onClick={() => {
                onUseEarliest(at);
                onOpenChange(false);
              }}
            >
              Use {formatTime(at)}
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ViolationList({ violations }: { violations: ViolationDto[] }) {
  if (!violations.length) return null;
  return (
    <ul className="flex flex-col gap-1.5 rounded-card border border-hairline bg-surface p-4">
      {violations.map((v) => (
        <li key={v.code} className="flex items-start gap-2 text-[13px] text-fg">
          <Lock className="mt-0.5 size-4 shrink-0 text-fg-3" strokeWidth={1.5} aria-hidden />
          <span>
            <span className="font-medium">{RULE_TITLE[v.code] ?? "Booking rule"}.</span> {v.message}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function ConflictPanel({ conflicts, raceDetected }: { conflicts: ConflictDto[]; raceDetected?: boolean }) {
  if (!conflicts.length) return null;
  return (
    <section className="rounded-card border border-hairline border-l-2 border-l-conflict bg-surface p-4" aria-live="polite">
      <h3 className="flex items-center gap-2 text-sm font-medium text-conflict">
        <AlertTriangle className="size-4" aria-hidden />
        {raceDetected ? "Someone just booked this slot (blocked by the database)" : "This time overlaps another booking"}
      </h3>
      <ul className="mt-3 flex flex-col gap-1.5 text-[13px]">
        {conflicts.map((c) => (
          <li key={c.start} className="flex flex-wrap gap-x-2">
            <span className="font-mono">{formatRange(c.start, c.end, false)}</span>
            <span className="text-fg-2">
              {c.status === "approved" ? "Approved" : "Pending"} · {c.label}
            </span>
            <span className="text-conflict">overlaps {c.overlapMinutes} min</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function AlternativesPanel({
  alternatives,
  onUseSlot,
  otherRoomHref,
}: {
  alternatives: AlternativesDto | null;
  onUseSlot: (slot: { start: string; end: string }) => void;
  otherRoomHref: (roomId: string) => string;
}) {
  if (!alternatives || (!alternatives.sameRoomFreeSlots.length && !alternatives.similarRoomsSameTime.length)) return null;
  return (
    <section className="rounded-card border border-hairline border-l-2 border-l-accent bg-surface p-4">
      <h3 className="text-sm font-medium">Free alternatives</h3>
      {alternatives.sameRoomFreeSlots.length ? (
        <div className="mt-3">
          <p className="text-xs text-fg-3">Same room, same day</p>
          <ul className="mt-2 flex flex-col gap-1.5">
            {alternatives.sameRoomFreeSlots.map((s) => (
              <li key={s.start} className="flex items-center justify-between gap-3">
                <span className="font-mono text-[13px]">{formatRange(s.start, s.end)}</span>
                <Button type="button" variant="secondary" size="sm" onClick={() => onUseSlot(s)}>
                  Use this
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {alternatives.similarRoomsSameTime.length ? (
        <div className="mt-4">
          <p className="text-xs text-fg-3">Similar rooms at the same time</p>
          <ul className="mt-2 flex flex-col gap-1.5">
            {alternatives.similarRoomsSameTime.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-[13px]">
                  <RoomPlate code={r.code} />
                  {r.name} · <span className="font-mono">{r.capacity}</span> seats
                </span>
                <Button asChild variant="secondary" size="sm">
                  <Link href={otherRoomHref(r.id)}>Use this</Link>
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
