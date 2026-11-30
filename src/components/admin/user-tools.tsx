"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, NativeSelect } from "@/components/ui/input";
import { FormMessage, SubmitButton, errProps } from "@/components/auth/form-bits";
import { createAdminAction, resetTwoFactorAction, unlockUserAction, updateUserAction, type AdminState } from "@/server/actions/admin";

export function CreateAdminForm() {
  const [state, action] = useActionState<AdminState, FormData>(createAdminAction, {});
  const f = state.fields ?? {};
  const data = state.data as { tempPassword: string | null } | undefined;
  if (state.message && data) {
    return (
      <div className="flex max-w-xl flex-col gap-3">
        <FormMessage message={state.message} />
        {data.tempPassword ? <p className="rounded-control border border-hairline bg-raised p-3 font-mono text-sm">{data.tempPassword}</p> : null}
      </div>
    );
  }
  return (
    <form action={action} className="flex max-w-xl flex-col gap-5" noValidate>
      <FormMessage error={state.error} />
      <Field id="name" label="Full name" error={f.name}>
        <Input id="name" name="name" defaultValue={state.values?.name} {...errProps("name", f.name)} />
      </Field>
      <Field id="email" label="Staff email" hint="Must be an @pu.edu.bd address" error={f.email}>
        <Input id="email" name="email" type="email" defaultValue={state.values?.email} {...errProps("email", f.email)} />
      </Field>
      <Field id="department" label="Department or office" error={f.department}>
        <Input id="department" name="department" defaultValue={state.values?.department} {...errProps("department", f.department)} />
      </Field>
      <p className="text-[13px] text-fg-2">They get a temporary password by email and must choose their own password and set up an authenticator at first sign-in.</p>
      <SubmitButton className="self-start">Create admin</SubmitButton>
    </form>
  );
}

export function UserRoleForm({ userId, role, status, self }: { userId: string; role: string; status: string; self: boolean }) {
  const [state, action] = useActionState<AdminState, FormData>(updateUserAction, {});
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <FormMessage error={state.error} message={state.message} />
      <input type="hidden" name="userId" value={userId} />
      <div className="flex flex-wrap items-end gap-3">
        <Field id="role" label="Role">
          <NativeSelect id="role" name="role" defaultValue={role} disabled={self} className="w-44">
            <option value="student">Student</option>
            <option value="club_rep">Club Rep</option>
            <option value="teacher">Teacher</option>
            <option value="admin">Admin</option>
            <option value="super_admin">Super Admin</option>
          </NativeSelect>
        </Field>
        <Field id="status" label="Status">
          <NativeSelect id="status" name="status" defaultValue={status} disabled={self} className="w-36">
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </NativeSelect>
        </Field>
        <SubmitButton disabled={self}>Save</SubmitButton>
      </div>
      <p className="text-xs text-fg-3">{self ? "You cannot change your own role or status." : "Saving signs this user out on every device so the change applies immediately."}</p>
    </form>
  );
}

export function UserSecurityTools({ userId, locked, twoFactor }: { userId: string; locked: boolean; twoFactor: boolean }) {
  const [resetState, reset, resetting] = useActionState<AdminState, FormData>(resetTwoFactorAction, {});
  const [unlockState, doUnlock, unlocking] = useActionState<AdminState, FormData>(unlockUserAction, {});
  return (
    <div className="flex flex-col gap-3">
      <FormMessage error={resetState.error ?? unlockState.error} message={resetState.message ?? unlockState.message} />
      <div className="flex flex-wrap gap-2">
        {twoFactor ? (
          <form action={reset}>
            <input type="hidden" name="userId" value={userId} />
            <Button type="submit" variant="secondary" size="sm" loading={resetting}>
              Reset two-step sign-in
            </Button>
          </form>
        ) : null}
        {locked ? (
          <form action={doUnlock}>
            <input type="hidden" name="userId" value={userId} />
            <Button type="submit" variant="secondary" size="sm" loading={unlocking}>
              Unlock account
            </Button>
          </form>
        ) : null}
      </div>
    </div>
  );
}
