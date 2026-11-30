"use client";

import { useActionState, useCallback, useState } from "react";
import { FormMessage, SubmitButton } from "@/components/auth/form-bits";
import { SlotPicker, type PickerRoom, type SlotStatus } from "@/components/booking/slot-picker";
import type { TimelineBlock } from "@/components/booking/day-timeline";
import type { AlternativesDto, ConflictDto } from "@/components/booking/panels";
import type { Policy } from "@/lib/policy/config";
import type { Role } from "@/lib/rbac/permissions";
import { rescheduleBookingAction, type BookingFormState } from "@/server/actions/booking";

export function RescheduleForm(props: {
  bookingId: string;
  room: PickerRoom;
  dateKey: string;
  blocks: TimelineBlock[];
  ghost?: { start: number; end: number };
  policy: Policy;
  actor: { role: Role; status: string };
  activeCount: number;
  attendees: number;
  initial?: { start: number; end: number };
  original: { start: string; end: string };
}) {
  const [state, action] = useActionState<BookingFormState, FormData>(rescheduleBookingAction, {});
  const [slot, setSlot] = useState<SlotStatus | null>(null);
  const onChange = useCallback((s: SlotStatus) => setSlot(s), []);
  const conflict = state.conflict as { conflicts: ConflictDto[]; raceDetected: boolean; alternatives: AlternativesDto } | undefined;
  const unchanged = slot?.startIso === new Date(props.original.start).toISOString() && slot?.endIso === new Date(props.original.end).toISOString();
  const blocked = !slot || !slot.ok || unchanged;

  return (
    <form action={action} className="flex flex-col gap-6" noValidate>
      <SlotPicker
        room={props.room}
        dateKey={props.dateKey}
        blocks={props.blocks}
        policy={props.policy}
        actor={props.actor}
        activeCount={props.activeCount}
        attendees={props.attendees}
        initial={props.initial}
        excludeId={props.bookingId}
        ghost={props.ghost}
        basePath={`/bookings/${props.bookingId}/reschedule`}
        serverViolations={state.violations}
        serverConflict={conflict ?? null}
        onChange={onChange}
      />
      <input type="hidden" name="bookingId" value={props.bookingId} />
      <input type="hidden" name="roomId" value={props.room.id} />
      <input type="hidden" name="start" value={slot?.startIso ?? ""} />
      <input type="hidden" name="end" value={slot?.endIso ?? ""} />
      <FormMessage error={!state.violations && !conflict ? state.error : undefined} />
      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton disabled={blocked}>Move booking</SubmitButton>
        {blocked ? <p className="text-[13px] text-fg-2">{unchanged ? "Choose a different time" : slot?.reason}</p> : null}
      </div>
    </form>
  );
}
