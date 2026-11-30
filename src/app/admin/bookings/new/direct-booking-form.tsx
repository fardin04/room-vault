"use client";

import { useActionState, useState } from "react";
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/input";
import { FormMessage, SubmitButton, errProps } from "@/components/auth/form-bits";
import { ConflictPanel, type ConflictDto } from "@/components/booking/panels";
import { minuteLabel } from "@/lib/format";
import { PURPOSES, PURPOSE_LABEL } from "@/lib/validation/booking";
import { directBookingAction, type AdminState } from "@/server/actions/admin";

const TIMES = Array.from({ length: (22 - 7) * 4 + 1 }, (_, i) => 7 * 60 + i * 15);
const iso = (dateKey: string, min: number) =>
  new Date(`${dateKey}T${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}:00+06:00`).toISOString();

export function DirectBookingForm({ rooms, dateKey }: { rooms: { id: string; code: string; name: string; capacity: number }[]; dateKey: string }) {
  const [state, action] = useActionState<AdminState, FormData>(directBookingAction, {});
  const [d, setD] = useState(dateKey);
  const [s, setS] = useState(10 * 60);
  const [e, setE] = useState(12 * 60);
  const f = state.fields ?? {};
  const v = state.values ?? {};
  const conflict = state.conflict as { conflicts: ConflictDto[]; raceDetected: boolean } | undefined;
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <FormMessage error={!conflict ? state.error : undefined} />
      {conflict ? <ConflictPanel conflicts={conflict.conflicts} raceDetected={conflict.raceDetected} /> : null}
      <input type="hidden" name="start" value={iso(d, s)} />
      <input type="hidden" name="end" value={iso(d, e)} />
      <Field id="roomId" label="Room" error={f.roomId}>
        <NativeSelect id="roomId" name="roomId" defaultValue={v.roomId ?? ""}>
          <option value="" disabled>
            Choose a room
          </option>
          {rooms.map((r) => (
            <option key={r.id} value={r.id}>
              {r.code} · {r.name} ({r.capacity} seats)
            </option>
          ))}
        </NativeSelect>
      </Field>
      <div className="flex flex-wrap gap-3">
        <Field id="d-date" label="Date">
          <Input id="d-date" type="date" value={d} onChange={(ev) => setD(ev.target.value)} className="w-40" />
        </Field>
        <Field id="d-start" label="Start">
          <NativeSelect id="d-start" value={s} onChange={(ev) => setS(Number(ev.target.value))} className="w-32 font-mono">
            {TIMES.slice(0, -1).map((m) => (
              <option key={m} value={m}>{minuteLabel(m, false)}</option>
            ))}
          </NativeSelect>
        </Field>
        <Field id="d-end" label="End">
          <NativeSelect id="d-end" value={e} onChange={(ev) => setE(Number(ev.target.value))} className="w-32 font-mono">
            {TIMES.filter((m) => m > s).map((m) => (
              <option key={m} value={m}>{minuteLabel(m, false)}</option>
            ))}
          </NativeSelect>
        </Field>
      </div>
      <Field id="title" label="Title" error={f.title}>
        <Input id="title" name="title" maxLength={120} defaultValue={v.title} {...errProps("title", f.title)} />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="purpose" label="Purpose" error={f.purpose}>
          <NativeSelect id="purpose" name="purpose" defaultValue={v.purpose ?? ""}>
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
        <Field id="attendees" label="People" error={f.attendees}>
          <Input id="attendees" name="attendees" type="number" min={1} defaultValue={v.attendees ?? "30"} className="font-mono" {...errProps("attendees", f.attendees)} />
        </Field>
      </div>
      <Field id="description" label="Details (optional)">
        <Textarea id="description" name="description" maxLength={1000} defaultValue={v.description} />
      </Field>
      <SubmitButton className="self-start">Create booking</SubmitButton>
    </form>
  );
}
