"use client";

import { useActionState } from "react";
import { Field, Input } from "@/components/ui/input";
import { FormMessage, SubmitButton, errProps } from "@/components/auth/form-bits";
import { Turnstile } from "@/components/auth/turnstile";
import { staffLoginAction } from "@/server/actions/auth";
import { PasswordInput } from "@/components/ui/password-input";

export function StaffLoginForm({ gateKey }: { gateKey: string }) {
  const [state, action] = useActionState(staffLoginAction, {});
  const f = state.fields ?? {};
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <FormMessage error={state.error} />
      <input type="hidden" name="gateKey" value={gateKey} />
      <Field id="email" label="Staff email" error={f.email}>
        <Input id="email" name="email" type="email" autoComplete="username" defaultValue={state.values?.email} {...errProps("email", f.email)} />
      </Field>
      <Field id="password" label="Password" error={f.password}>
        <PasswordInput id="password" name="password" autoComplete="current-password" {...errProps("password", f.password)} />
      </Field>
      <Turnstile />
      <SubmitButton className="w-full">Continue</SubmitButton>
    </form>
  );
}
