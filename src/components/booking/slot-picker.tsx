"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, ChevronLeft, ChevronRight, Lock } from "lucide-react";
import { Input, Label, NativeSelect } from "@/components/ui/input";
import { DayTimeline, type TimelineBlock } from "./day-timeline";
import { AlternativesPanel, ConflictPanel, PolicyDialog, ViolationList, type AlternativesDto, type ConflictDto, type ViolationDto } from "./panels";
import { evaluatePolicy, earliestValidStart, leadTierFor, humanMinutes } from "@/lib/policy/evaluate";
import type { Policy } from "@/lib/policy/config";
import type { Role } from "@/lib/rbac/permissions";
import { formatDuration, minuteLabel, minuteOfDay } from "@/lib/format";
import { cn } from "@/lib/utils";
import { checkSlotAction } from "@/server/actions/booking";

export type PickerRoom = { id: string; code: string; type: "classroom" | "lab" | "seminar_room"; capacity: number; openTime: string; closeTime: string };
export type SlotStatus = { startIso: string; endIso: string; ok: boolean; reason: string | null };

const POPUP_CODES = ["LEAD_TIME", "OUTSIDE_HOURS", "MAX_DURATION", "CAPACITY", "ROOM_TYPE_NOT_ALLOWED", "QUOTA_EXCEEDED"];
const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const isoAt = (dateKey: string, min: number) =>
  new Date(`${dateKey}T${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}:00+06:00`).toISOString();
const shiftDate = (dateKey: string, days: number) => new Date(Date.parse(`${dateKey}T12:00:00+06:00`) + days * 86400000).toISOString().slice(0, 10);

export function SlotPicker({
  room,
  dateKey,
  blocks,
  policy,
  actor,
  activeCount,
  attendees,
  initial,
  excludeId,
  ghost,
  basePath,
  serverViolations,
  serverConflict,
  onChange,
}: {
  room: PickerRoom;
  dateKey: string;
  blocks: TimelineBlock[];
  policy: Policy;
  actor: { role: Role; status: string };
  activeCount: number;
  attendees: number;
  initial?: { start: number; end: number };
  excludeId?: string;
  ghost?: { start: number; end: number };
  /** Page path without query; date changes navigate to `${basePath}?date=...` to load that day. */
  basePath: string;
  serverViolations?: ViolationDto[];
  serverConflict?: { conflicts: ConflictDto[]; raceDetected: boolean; alternatives: AlternativesDto } | null;
  onChange: (s: SlotStatus) => void;
}) {
  const router = useRouter();
  const open = toMin(room.openTime);
  const close = toMin(room.closeTime);
  const [start, setStart] = useState(initial?.start ?? Math.max(open, 14 * 60));
  const [end, setEnd] = useState(initial?.end ?? Math.min(close, (initial?.start ?? Math.max(open, 14 * 60)) + 60));
  const [server, setServer] = useState<{ key: string; result: Awaited<ReturnType<typeof checkSlotAction>> } | null>(null);
  // Submit errors (e.g. a lost race) are shown until the selection changes after them.
  const [dismissed, setDismissed] = useState<unknown>(null);
  const [nowInfo] = useState(() => ({ today: new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10), minute: minuteOfDay(new Date()) }));
  const [dialogOpen, setDialogOpen] = useState(false);
  const seenCodes = useRef(new Set<string>());
  const drag = useRef<{ anchor: number } | null>(null);

  const startIso = isoAt(dateKey, start);
  const endIso = isoAt(dateKey, end);
  const dur = end - start;

  // Instant local check (same pure engine the server runs). Blocks for this booking itself are excluded.
  const local = useMemo(() => {
    const now = new Date();
    const violations = evaluatePolicy({ input: { start: new Date(startIso), end: new Date(endIso), attendees }, room, actor, policy, now, activeCount });
    const conflicts = blocks
      .filter((b) => b.start < end && start < b.end)
      .map((b) => ({ start: Math.max(b.start, start), end: Math.min(b.end, end), block: b }));
    return { violations, conflicts };
  }, [startIso, endIso, attendees, room, actor, policy, activeCount, blocks, start, end]);

  const key = `${startIso}|${endIso}|${attendees}`;
  // Authoritative server check (also returns alternatives), debounced. Results are kept with the input they answer.
  useEffect(() => {
    const t = setTimeout(async () => {
      const result = await checkSlotAction({ roomId: room.id, start: startIso, end: endIso, attendees, excludeId });
      setServer({ key: `${startIso}|${endIso}|${attendees}`, result });
    }, 350);
    return () => clearTimeout(t);
  }, [room.id, startIso, endIso, attendees, excludeId]);

  const submitted = (serverViolations?.length || serverConflict) && dismissed !== (serverConflict ?? serverViolations) ? { violations: serverViolations, conflict: serverConflict } : null;

  const fresh = server?.key === key ? server.result : null;
  const violations: ViolationDto[] = submitted?.violations?.length ? submitted.violations : (fresh?.violations ?? local.violations);
  const conflicts: ConflictDto[] = submitted?.conflict?.conflicts ?? fresh?.conflicts ?? [];
  const hasConflict = local.conflicts.length > 0 || conflicts.length > 0;
  const alternatives = (submitted?.conflict?.alternatives ?? fresh?.alternatives ?? null) as AlternativesDto | null;
  const reason = violations[0]?.message ?? (hasConflict ? "This time overlaps another booking." : null);

  useEffect(() => {
    onChange({ startIso, endIso, ok: !reason, reason });
  }, [startIso, endIso, reason, onChange]);


  const tier = leadTierFor(policy, dur);
  const earliest = useMemo(() => earliestValidStart(policy, room, Math.max(dur, policy.minDurationMin), new Date()), [policy, room, dur]);
  let blockedUntil: number | undefined;
  if (earliest) {
    if (earliest >= new Date(isoAt(dateKey, 24 * 60))) blockedUntil = close;
    else if (earliest > new Date(isoAt(dateKey, 0))) blockedUntil = minuteOfDay(earliest);
  }

  function setRange(s: number, e: number) {
    setDismissed(serverConflict ?? serverViolations ?? null);
    const ss = Math.max(open, Math.min(s, close - 15));
    const ee = Math.max(ss + 15, Math.min(e, close));
    setStart(ss);
    setEnd(ee);
    // Pop the rule dialog the first time each rule is broken (computed here, in the event, not during render).
    const v = evaluatePolicy({ input: { start: new Date(isoAt(dateKey, ss)), end: new Date(isoAt(dateKey, ee)), attendees }, room, actor, policy, now: new Date(), activeCount });
    const firstNew = v.find((x) => POPUP_CODES.includes(x.code) && !seenCodes.current.has(x.code));
    if (firstNew) {
      seenCodes.current.add(firstNew.code);
      setDialogOpen(true);
    }
  }
  function applyIso(iso: string, keepDuration = true) {
    const d = new Date(iso);
    const key = new Date(d.getTime() + 6 * 3600000).toISOString().slice(0, 10);
    const m = minuteOfDay(d);
    if (key !== dateKey) {
      router.push(`${basePath}?date=${key}&start=${m}&end=${m + dur}`);
      return;
    }
    setRange(m, keepDuration ? m + dur : end);
  }

  const minuteAt = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const raw = open + ((e.clientX - r.left) / r.width) * (close - open);
    return Math.max(open, Math.min(close, Math.floor(raw / 15) * 15));
  };
  const trackProps = () => ({
    className: "relative h-14 flex-1 cursor-crosshair touch-none overflow-hidden rounded-control border border-hairline bg-surface select-none",
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      const m = minuteAt(e);
      drag.current = { anchor: m };
      setRange(m, m + 60);
    },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
      if (!drag.current) return;
      const m = minuteAt(e);
      const a = drag.current.anchor;
      if (Math.abs(m - a) >= 15) setRange(Math.min(a, m), Math.max(a, m));
    },
    onPointerUp: () => {
      drag.current = null;
    },
  });

  const times: number[] = [];
  for (let m = open; m <= close; m += 15) times.push(m);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="date">Date</Label>
          <div className="flex items-center gap-1">
            <button type="button" aria-label="Previous day" className="inline-flex size-9 items-center justify-center rounded-control text-fg-2 hover:bg-raised" onClick={() => router.push(`${basePath}?date=${shiftDate(dateKey, -1)}&start=${start}&end=${end}`)}>
              <ChevronLeft className="size-4" />
            </button>
            <Input id="date" type="date" value={dateKey} onChange={(e) => e.target.value && router.push(`${basePath}?date=${e.target.value}&start=${start}&end=${end}`)} className="w-40" />
            <button type="button" aria-label="Next day" className="inline-flex size-9 items-center justify-center rounded-control text-fg-2 hover:bg-raised" onClick={() => router.push(`${basePath}?date=${shiftDate(dateKey, 1)}&start=${start}&end=${end}`)}>
              <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="start">Start</Label>
          <NativeSelect id="start" value={start} onChange={(e) => setRange(Number(e.target.value), Number(e.target.value) + dur)} className="w-32 font-mono">
            {times.slice(0, -1).map((m) => (
              <option key={m} value={m}>{minuteLabel(m, false)}</option>
            ))}
          </NativeSelect>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="end">End</Label>
          <NativeSelect id="end" value={end} onChange={(e) => setRange(start, Number(e.target.value))} className="w-32 font-mono">
            {times.filter((m) => m > start).map((m) => (
              <option key={m} value={m}>{minuteLabel(m, false)}</option>
            ))}
          </NativeSelect>
        </div>
        <p className={cn("flex items-center gap-1.5 pb-2 text-[13px]", reason ? "text-fg-2" : "text-approved")}>
          {reason ? <Lock className="size-4 text-fg-3" aria-hidden /> : <CheckCircle2 className="size-4" aria-hidden />}
          <span className="font-mono">{formatDuration(Math.max(dur, 0))}</span>
          {tier ? <span>· needs {humanMinutes(tier.minLeadMin)}&apos; notice</span> : null}
          {!reason ? <span>· free</span> : null}
        </p>
      </div>

      <div className="rounded-panel border border-hairline bg-bg-deep p-4">
        <DayTimeline
          rows={[{ id: room.id, code: room.code, blocks }]}
          open={open}
          close={close}
          labelStep={1}
          now={dateKey === nowInfo.today ? nowInfo.minute : undefined}
          blockedUntil={blockedUntil}
          blockedText={tier && blockedUntil ? `Too soon · needs ${humanMinutes(tier.minLeadMin)}' notice` : undefined}
          ghost={ghost}
          selection={{
            start,
            end,
            conflicts: local.conflicts.map((c) => ({
              start: c.start,
              end: c.end,
              text: `Overlaps ${c.end - c.start} min with ${c.block.status === "approved" ? "Approved" : "Pending"} booking ${minuteLabel(c.block.start, false)} – ${minuteLabel(c.block.end, false)}`,
            })),
          }}
          trackProps={trackProps}
        />
        <p className="mt-2 text-xs text-fg-3">Drag on the timeline to choose a time, or use Start and End</p>
      </div>

      <ViolationList violations={violations} />
      <ConflictPanel conflicts={conflicts} raceDetected={submitted?.conflict?.raceDetected} />
      <AlternativesPanel
        alternatives={alternatives}
        onUseSlot={(s) => applyIso(s.start)}
        otherRoomHref={(id) => `/rooms/${id}/book?date=${dateKey}&start=${start}&end=${end}`}
      />
      <PolicyDialog violation={violations.find((v) => v.earliestAllowedStart) ?? violations[0] ?? null} open={dialogOpen} onOpenChange={setDialogOpen} onUseEarliest={(iso) => applyIso(iso)} />
    </div>
  );
}
