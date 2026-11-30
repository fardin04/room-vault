"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/input";
import { FormMessage, SubmitButton, errProps } from "@/components/auth/form-bits";
import { minuteLabel } from "@/lib/format";
import { adminRescheduleAction, clubVerifyAction, type AdminState } from "@/server/actions/admin";

export function ClubVerifyButton({ userId, verified }: { userId: string; verified: boolean }) {
  const [state, action, pending] = useActionState<AdminState, FormData>(clubVerifyAction, {});
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="verified" value={String(!verified)} />
      <p className="text-[13px] text-fg-2">{verified ? "Club role verified" : "Club role not verified yet"}</p>
      <Button type="submit" size="sm" variant={verified ? "ghost" : "secondary"} loading={pending} className="self-start">
        {verified ? "Remove verification" : "Verify club role"}
      </Button>
      <FormMessage error={state.error} message={state.message} />
    </form>
  );
}

const iso = (dateKey: string, min: number) =>
  new Date(`${dateKey}T${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}:00+06:00`).toISOString();
const TIMES = Array.from({ length: 24 * 4 + 1 }, (_, i) => i * 15).filter((m) => m >= 7 * 60 && m <= 22 * 60);

/** Simple staff move: date + start/end + reason. The server re-checks hours, capacity and the overlap constraint. */
export function AdminRescheduleForm({ bookingId, dateKey, start, end }: { bookingId: string; dateKey: string; start: number; end: number }) {
  const [state, action] = useActionState<AdminState, FormData>(adminRescheduleAction, {});
  const [d, setD] = useState(dateKey);
  const [s, setS] = useState(start);
  const [e, setE] = useState(end);
  return (
    <form action={action} className="flex max-w-xl flex-col gap-4" noValidate>
      <FormMessage error={state.error && !state.fields?.reason ? state.error : undefined} message={state.message} />
      <input type="hidden" name="bookingId" value={bookingId} />
      <input type="hidden" name="start" value={iso(d, s)} />
      <input type="hidden" name="end" value={iso(d, e)} />
      <div className="flex flex-wrap gap-3">
        <Field id="rs-date" label="Date">
          <Input id="rs-date" type="date" value={d} onChange={(ev) => setD(ev.target.value)} className="w-40" />
        </Field>
        <Field id="rs-start" label="Start">
          <NativeSelect id="rs-start" value={s} onChange={(ev) => setS(Number(ev.target.value))} className="w-32 font-mono">
            {TIMES.slice(0, -1).map((m) => (
              <option key={m} value={m}>{minuteLabel(m, false)}</option>
            ))}
          </NativeSelect>
        </Field>
        <Field id="rs-end" label="End">
          <NativeSelect id="rs-end" value={e} onChange={(ev) => setE(Number(ev.target.value))} className="w-32 font-mono">
            {TIMES.filter((m) => m > s).map((m) => (
              <option key={m} value={m}>{minuteLabel(m, false)}</option>
            ))}
          </NativeSelect>
        </Field>
      </div>
      <Field id="rs-reason" label="Reason" hint="At least 10 characters; sent to the requester" error={state.fields?.reason}>
        <Textarea id="rs-reason" name="reason" maxLength={500} {...errProps("rs-reason", state.fields?.reason)} />
      </Field>
      <SubmitButton className="self-start">Move booking</SubmitButton>
    </form>
  );
}
