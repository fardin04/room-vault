"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Field, Input } from "@/components/ui/input";
import { FormMessage, SubmitButton, errProps } from "@/components/auth/form-bits";
import { Turnstile } from "@/components/auth/turnstile";
import { loginAction } from "@/server/actions/auth";
import { PasswordInput } from "@/components/ui/password-input";

export function LoginForm({ next, notice }: { next?: string; notice?: string }) {
  const [state, action] = useActionState(loginAction, {});
  const f = state.fields ?? {};
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <FormMessage error={state.error} message={!state.error ? notice : undefined} />
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <Field id="email" label="PU email" error={f.email}>
        <Input id="email" name="email" type="email" autoComplete="username" required defaultValue={state.values?.email} {...errProps("email", f.email)} />
      </Field>
      <div className="flex flex-col gap-1.5">
        <Field id="password" label="Password" error={f.password}>
          <PasswordInput id="password" name="password" autoComplete="current-password" required {...errProps("password", f.password)} />
        </Field>
        <Link href="/forgot-password" className="self-end text-[13px] text-fg-2 underline-offset-4 hover:text-fg hover:underline">
          Forgot password
        </Link>
      </div>
      <Turnstile />
      <SubmitButton className="w-full">Sign in</SubmitButton>
    </form>
  );
}
