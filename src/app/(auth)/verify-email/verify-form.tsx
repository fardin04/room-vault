"use client";

import { useActionState, useEffect, useState } from "react";
import { OtpInput } from "@/components/auth/otp-input";
import { FormMessage, SubmitButton } from "@/components/auth/form-bits";
import { Button } from "@/components/ui/button";
import { resendCodeAction, verifyEmailAction } from "@/server/actions/auth";

const RESEND_AFTER = 60;

export function VerifyForm({ email }: { email: string }) {
  const [state, action] = useActionState(verifyEmailAction, {});
  const [resendState, resend, resending] = useActionState(resendCodeAction, {});
  const [wait, setWait] = useState(RESEND_AFTER);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  return (
    <div className="flex flex-col gap-6">
      <form action={action} className="flex flex-col gap-5" noValidate>
        <FormMessage error={state.error ?? state.fields?.otp ?? state.fields?.email} />
        <input type="hidden" name="email" value={email} />
        <OtpInput invalid={Boolean(state.fields?.otp)} />
        <SubmitButton className="w-full">Confirm</SubmitButton>
      </form>
      <form
        action={(fd) => {
          setWait(RESEND_AFTER);
          resend(fd);
        }}
        className="flex flex-col gap-3"
      >
        <input type="hidden" name="email" value={email} />
        <FormMessage error={resendState.error} message={resendState.message} />
        <Button type="submit" variant="ghost" size="sm" disabled={wait > 0 || resending} className="self-start">
          {wait > 0 ? (
            <span>
              Send a new code in <span className="font-mono tabular">{wait}s</span>
            </span>
          ) : (
            "Send a new code"
          )}
        </Button>
      </form>
    </div>
  );
}
