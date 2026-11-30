"use client";

import { useActionState, useState } from "react";
import { Field, Label } from "@/components/ui/input";
import { changePasswordAction } from "@/server/actions/account";
import { FormMessage, SubmitButton, errProps } from "./form-bits";
import { PasswordMeter } from "./password-meter";
import { PasswordInput } from "@/components/ui/password-input";

export function ChangePasswordForm({ returnTo }: { returnTo?: string }) {
  const [state, action] = useActionState(changePasswordAction, {});
  const [password, setPassword] = useState("");
  const f = state.fields ?? {};
  return (
    <form action={action} className="flex max-w-[400px] flex-col gap-5" noValidate>
      <FormMessage error={state.error} message={state.message} />
      {returnTo ? <input type="hidden" name="returnTo" value={returnTo} /> : null}
      <Field id="currentPassword" label="Current password" error={f.currentPassword}>
        <PasswordInput id="currentPassword" name="currentPassword" autoComplete="current-password" {...errProps("currentPassword", f.currentPassword)} />
      </Field>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="new-password">New password</Label>
        <PasswordInput
          id="new-password"
          name="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          {...errProps("new-password", f.password)}
        />
        {f.password ? (
          <p id="new-password-error" className="text-xs text-rejected">
            {f.password}
          </p>
        ) : (
          <PasswordMeter password={password} />
        )}
      </div>
      <Field id="confirmPassword" label="Confirm new password" error={f.confirmPassword}>
        <PasswordInput id="confirmPassword" name="confirmPassword" autoComplete="new-password" {...errProps("confirmPassword", f.confirmPassword)} />
      </Field>
      <SubmitButton className="self-start">Change password</SubmitButton>
    </form>
  );
}
