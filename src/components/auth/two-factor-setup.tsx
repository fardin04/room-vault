"use client";

import { useActionState, useState } from "react";
import { Copy } from "lucide-react";
import { Field, Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { confirmTwoFactorAction, startTwoFactorAction, type SetupState } from "@/server/actions/account";
import { FormMessage, SubmitButton, errProps } from "./form-bits";
import { PasswordInput } from "@/components/ui/password-input";

/** Password → QR code + backup codes (shown once) → first code turns 2FA on. */
export function TwoFactorSetup({ returnTo }: { returnTo?: string }) {
  const [start, startAction] = useActionState<SetupState, FormData>(startTwoFactorAction, {});
  const [confirm, confirmAction] = useActionState<SetupState, FormData>(confirmTwoFactorAction, {});
  const [copied, setCopied] = useState(false);

  if (!start.qr) {
    return (
      <form action={startAction} className="flex flex-col gap-5" noValidate>
        <FormMessage error={start.error} />
        <Field id="password" label="Confirm your password" error={start.fields?.password}>
          <PasswordInput id="password" name="password" autoComplete="current-password" {...errProps("password", start.fields?.password)} />
        </Field>
        <SubmitButton>Continue</SubmitButton>
      </form>
    );
  }

  const codes = start.backupCodes ?? [];
  return (
    <div className="flex flex-col gap-8">
      <section>
        <h2 className="text-base font-medium">1. Scan this code</h2>
        <div className="mt-4 flex flex-wrap items-start gap-6">
          {/* data: URL generated server-side; allowed by img-src data: */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={start.qr} alt="QR code for your authenticator app" width={192} height={192} className="rounded-card border border-hairline bg-white p-2" />
          <div className="min-w-0 flex-1 text-[13px] text-fg-2">
            <p>Can&apos;t scan? Enter this key in your app:</p>
            <p className="mt-2 break-all rounded-control border border-hairline bg-raised p-2 font-mono text-xs text-fg">{start.secret}</p>
          </div>
        </div>
      </section>

      <section>
        <h2 className="text-base font-medium">2. Save your backup codes</h2>
        <p className="mt-1 text-[13px] text-fg-2">Each works once if you lose your phone. They are shown only now.</p>
        <ul className="mt-4 grid grid-cols-2 gap-2 rounded-card border border-hairline bg-raised p-4 font-mono text-sm sm:grid-cols-5">
          {codes.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="mt-3"
          onClick={() => navigator.clipboard.writeText(codes.join("\n")).then(() => setCopied(true))}
        >
          <Copy aria-hidden />
          {copied ? "Copied" : "Copy codes"}
        </Button>
      </section>

      <form action={confirmAction} className="flex flex-col gap-5" noValidate>
        <h2 className="text-base font-medium">3. Enter the 6-digit code from the app</h2>
        <FormMessage error={confirm.error} />
        {returnTo ? <input type="hidden" name="returnTo" value={returnTo} /> : null}
        <Field id="code" label="Code" error={confirm.fields?.code}>
          <Input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" className="max-w-40 font-mono tracking-widest" {...errProps("code", confirm.fields?.code)} />
        </Field>
        <SubmitButton className="self-start">Turn on</SubmitButton>
      </form>
    </div>
  );
}
