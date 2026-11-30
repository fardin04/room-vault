"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { FormMessage, SubmitButton } from "@/components/auth/form-bits";
import { resetPolicyAction, savePolicyAction, type AdminState } from "@/server/actions/admin";

type Values = { leadShortH: number; leadMediumH: number; leadLongD: number; horizonDays: number; quotaStudent: number | null; quotaClubRep: number | null; quotaTeacher: number | null; revokeCutoffMin: number };

function Row({ name, label, unit, value, def, error, allowEmpty }: { name: keyof Values; label: string; unit: string; value: number | null; def: number | null; error?: string; allowEmpty?: boolean }) {
  return (
    <div className="grid items-center gap-2 px-5 py-3 sm:grid-cols-[1fr_160px_140px]">
      <Label htmlFor={name}>{label}</Label>
      <div className="flex items-center gap-2">
        <Input id={name} name={name} type="number" min={0} step="any" defaultValue={value ?? ""} placeholder={allowEmpty ? "No limit" : undefined} className="w-24 font-mono" aria-invalid={Boolean(error) || undefined} />
        <span className="text-[13px] text-fg-2">{unit}</span>
      </div>
      <span className="text-xs text-fg-3">Default {def ?? "no limit"}</span>
      {error ? <p className="text-xs text-rejected sm:col-span-3">{error}</p> : null}
    </div>
  );
}

export function PolicyForm({ current, defaults }: { current: Values; defaults: Values }) {
  const [state, action] = useActionState<AdminState, FormData>(savePolicyAction, {});
  const [resetState, reset, resetting] = useActionState<AdminState, FormData>(resetPolicyAction, {});
  const f = state.fields ?? {};
  return (
    <div className="flex flex-col gap-6">
      <form action={action} className="flex flex-col gap-6" noValidate>
        <FormMessage error={state.error} message={state.message ?? resetState.message} />
        <section>
          <h2 className="mb-2 text-base font-medium">Notice needed before a booking starts</h2>
          <div className="divide-y divide-hairline rounded-card border border-hairline bg-surface">
            <Row name="leadShortH" label="Bookings up to 1 hour" unit="hours" value={current.leadShortH} def={defaults.leadShortH} error={f.leadShortMin} />
            <Row name="leadMediumH" label="Over 1 hour, up to 4 hours" unit="hours" value={current.leadMediumH} def={defaults.leadMediumH} error={f.leadMediumMin} />
            <Row name="leadLongD" label="Over 4 hours, up to 12 hours" unit="days" value={current.leadLongD} def={defaults.leadLongD} error={f.leadLongMin} />
          </div>
        </section>
        <section>
          <h2 className="mb-2 text-base font-medium">Limits</h2>
          <div className="divide-y divide-hairline rounded-card border border-hairline bg-surface">
            <Row name="horizonDays" label="How far ahead people can book" unit="days" value={current.horizonDays} def={defaults.horizonDays} error={f.horizonDays} />
            <Row name="quotaStudent" label="Active bookings per student" unit="bookings" value={current.quotaStudent} def={defaults.quotaStudent} allowEmpty error={f.quotaStudent} />
            <Row name="quotaClubRep" label="Active bookings per club rep" unit="bookings" value={current.quotaClubRep} def={defaults.quotaClubRep} allowEmpty error={f.quotaClubRep} />
            <Row name="quotaTeacher" label="Active bookings per teacher" unit="bookings" value={current.quotaTeacher} def={defaults.quotaTeacher} allowEmpty error={f.quotaTeacher} />
            <Row name="revokeCutoffMin" label="Normal revoke allowed until (emergency after)" unit="min before" value={current.revokeCutoffMin} def={defaults.revokeCutoffMin} error={f.revokeCutoffMin} />
          </div>
        </section>
        <SubmitButton className="self-start">Save policy</SubmitButton>
      </form>
      <form action={reset}>
        <Button type="submit" variant="ghost" size="sm" loading={resetting}>
          Reset everything to the defaults
        </Button>
      </form>
    </div>
  );
}
