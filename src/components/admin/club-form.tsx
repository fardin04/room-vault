"use client";

import { useActionState } from "react";
import { Input } from "@/components/ui/input";
import { FormMessage, SubmitButton } from "@/components/auth/form-bits";
import { saveClubAction, type AdminState } from "@/server/actions/admin";

/** Inline edit for one club, or the "add" form when no club is given. */
export function ClubForm({ club }: { club?: { id: string; name: string; shortName: string; isActive: boolean; members: number } }) {
  const [state, action] = useActionState<AdminState, FormData>(saveClubAction, {});
  return (
    <form action={action} className="flex flex-col gap-2" noValidate>
      {club ? <input type="hidden" name="clubId" value={club.id} /> : null}
      <div className="flex flex-wrap items-center gap-3">
        <Input name="name" defaultValue={club?.name} placeholder="PU Chess Club" aria-label="Club name" className="w-64" aria-invalid={Boolean(state.fields?.name) || undefined} />
        <Input name="shortName" defaultValue={club?.shortName} placeholder="Chess" aria-label="Short name" className="w-32" />
        <label className="flex items-center gap-2 text-[13px]">
          <input type="checkbox" name="isActive" defaultChecked={club ? club.isActive : true} className="accent-[var(--accent)]" />
          Active
        </label>
        {club ? <span className="font-mono text-xs text-fg-3">{club.members} members</span> : null}
        <SubmitButton className="ml-auto">{club ? "Save" : "Add club"}</SubmitButton>
      </div>
      <FormMessage error={state.error ?? state.fields?.name ?? state.fields?.shortName} message={state.message} />
    </form>
  );
}
