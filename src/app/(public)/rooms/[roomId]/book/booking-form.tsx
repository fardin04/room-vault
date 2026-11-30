"use client";

import { useActionState, useCallback, useState } from "react";
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/input";
import { FormMessage, SubmitButton, errProps } from "@/components/auth/form-bits";
import { SlotPicker, type PickerRoom, type SlotStatus } from "@/components/booking/slot-picker";
import { RecurringOption } from "@/components/booking/recurring-option";
import type { TimelineBlock } from "@/components/booking/day-timeline";
import type { ConflictDto, AlternativesDto } from "@/components/booking/panels";
import type { Policy } from "@/lib/policy/config";
import type { Role } from "@/lib/rbac/permissions";
import { PURPOSES, PURPOSE_LABEL } from "@/lib/validation/booking";
import { createBookingAction, type BookingFormState } from "@/server/actions/booking";

export function BookingForm(props: {
  room: PickerRoom;
  dateKey: string;
  blocks: TimelineBlock[];
  policy: Policy;
  actor: { role: Role; status: string };
  activeCount: number;
  initial?: { start: number; end: number };
}) {
  const [state, action] = useActionState<BookingFormState, FormData>(createBookingAction, {});
  const [attendees, setAttendees] = useState(Math.min(20, props.room.capacity));
  const [slot, setSlot] = useState<SlotStatus | null>(null);
  const onChange = useCallback((s: SlotStatus) => setSlot(s), []);
  const f = state.fields ?? {};
  const conflict = state.conflict as { conflicts: ConflictDto[]; raceDetected: boolean; alternatives: AlternativesDto } | undefined;
  const blocked = !slot || !slot.ok;

  return (
    <form action={action} className="flex flex-col gap-8" noValidate>
      <SlotPicker
        {...props}
        attendees={attendees}
        basePath={`/rooms/${props.room.id}/book`}
        serverViolations={state.violations}
        serverConflict={conflict ?? null}
        onChange={onChange}
      />

      <input type="hidden" name="roomId" value={props.room.id} />
      <input type="hidden" name="start" value={slot?.startIso ?? ""} />
      <input type="hidden" name="end" value={slot?.endIso ?? ""} />

      <section className="grid max-w-2xl gap-5">
        <h2 className="text-base font-medium">About the booking</h2>
        <FormMessage error={!state.violations && !conflict ? state.error : undefined} />
        <Field id="title" label="Title" hint="Shown to staff. Others only see the purpose" error={f.title}>
          <Input id="title" name="title" maxLength={120} placeholder="CSE 220 make-up class" defaultValue={state.values?.title} {...errProps("title", f.title)} />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="purpose" label="Purpose" error={f.purpose}>
            <NativeSelect id="purpose" name="purpose" defaultValue={state.values?.purpose ?? ""} {...errProps("purpose", f.purpose)}>
              <option value="" disabled>
                Choose a purpose
              </option>
              {PURPOSES.map((p) => (
                <option key={p} value={p}>
                  {p === "other" ? "Other" : PURPOSE_LABEL[p]}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field id="attendees" label="People attending" hint={`This room fits ${props.room.capacity}`} error={f.attendees}>
            <Input
              id="attendees"
              name="attendees"
              type="number"
              min={1}
              max={1000}
              value={attendees}
              onChange={(e) => setAttendees(Math.max(1, Number(e.target.value) || 1))}
              className="font-mono"
              {...errProps("attendees", f.attendees)}
            />
          </Field>
        </div>
        {props.policy.recurringWeeks[props.actor.role] ? (
          <RecurringOption roomId={props.room.id} startIso={slot?.startIso} endIso={slot?.endIso} attendees={attendees} maxWeeks={props.policy.recurringWeeks[props.actor.role]} />
        ) : null}
        <Field id="description" label="Details (optional)" error={f.description}>
          <Textarea id="description" name="description" maxLength={1000} defaultValue={state.values?.description} {...errProps("description", f.description)} />
        </Field>
        <div className="flex flex-wrap items-center gap-4">
          <SubmitButton disabled={blocked}>Request room</SubmitButton>
          {blocked && slot?.reason ? <p className="text-[13px] text-fg-2">{slot.reason}</p> : null}
        </div>
      </section>
    </form>
  );
}
