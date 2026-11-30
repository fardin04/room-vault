"use client";

import { useActionState } from "react";
import { Field, Input } from "@/components/ui/input";
import { FormMessage, SubmitButton, errProps } from "./form-bits";

type State = { error?: string; fields?: Partial<Record<string, string>> };

/** TOTP or backup code entry, shared by the user and staff sign-in flows. */
export function SecondFactorForm({
  action: serverAction,
  hidden = {},
}: {
  action: (s: State, fd: FormData) => Promise<State>;
  hidden?: Record<string, string>;
}) {
  const [state, action] = useActionState(serverAction, {});
  const f = state.fields ?? {};
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <FormMessage error={state.error} />
      {Object.entries(hidden).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <Field id="code" label="Code" hint="Backup codes work once each" error={f.code}>
        <Input
          id="code"
          name="code"
          inputMode="text"
          autoComplete="one-time-code"
          autoFocus
          className="font-mono tracking-widest"
          {...errProps("code", f.code)}
        />
      </Field>
      <SubmitButton className="w-full">Continue</SubmitButton>
    </form>
  );
}
