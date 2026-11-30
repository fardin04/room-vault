"use client";

import { useActionState, useState } from "react";
import { Field, Label } from "@/components/ui/input";
import { FormMessage, SubmitButton, errProps } from "@/components/auth/form-bits";
import { OtpInput } from "@/components/auth/otp-input";
import { PasswordMeter } from "@/components/auth/password-meter";
import { resetPasswordAction } from "@/server/actions/auth";
import { PasswordInput } from "@/components/ui/password-input";

export function ResetForm({ email }: { email: string }) {
  const [state, action] = useActionState(resetPasswordAction, {});
  const [password, setPassword] = useState("");
  const f = state.fields ?? {};
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <FormMessage error={state.error ?? f.email} />
      <input type="hidden" name="email" value={email} />
      <div className="flex flex-col gap-1.5">
        <Label>Code</Label>
        <OtpInput invalid={Boolean(f.otp)} describedBy={f.otp ? "otp-error" : undefined} />
        {f.otp ? (
          <p id="otp-error" className="text-xs text-rejected">
            {f.otp}
          </p>
        ) : null}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password">New password</Label>
        <PasswordInput
          id="password"
          name="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          {...errProps("password", f.password)}
        />
        {f.password ? (
          <p id="password-error" className="text-xs text-rejected">
            {f.password}
          </p>
        ) : (
          <PasswordMeter password={password} />
        )}
      </div>
      <Field id="confirmPassword" label="Confirm new password" error={f.confirmPassword}>
        <PasswordInput id="confirmPassword" name="confirmPassword" autoComplete="new-password" {...errProps("confirmPassword", f.confirmPassword)} />
      </Field>
      <SubmitButton className="w-full">Change password</SubmitButton>
    </form>
  );
}
