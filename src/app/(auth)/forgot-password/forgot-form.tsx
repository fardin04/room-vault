"use client";

import { useActionState } from "react";
import { Field, Input } from "@/components/ui/input";
import { FormMessage, SubmitButton, errProps } from "@/components/auth/form-bits";
import { Turnstile } from "@/components/auth/turnstile";
import { forgotPasswordAction } from "@/server/actions/auth";

export function ForgotForm() {
  const [state, action] = useActionState(forgotPasswordAction, {});
  const f = state.fields ?? {};
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <FormMessage error={state.error} />
      <Field id="email" label="PU email" error={f.email}>
        <Input id="email" name="email" type="email" autoComplete="email" required {...errProps("email", f.email)} />
      </Field>
      <Turnstile />
      <SubmitButton className="w-full">Send code</SubmitButton>
    </form>
  );
}
