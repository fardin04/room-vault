"use client";

import { useActionState } from "react";
import { Monitor } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import { FormMessage, SubmitButton, errProps } from "@/components/auth/form-bits";
import { formatDate, formatTime } from "@/lib/format";
import { disableTwoFactorAction, revokeOtherSessionsAction, revokeSessionAction } from "@/server/actions/account";
import { PasswordInput } from "@/components/ui/password-input";

export function DisableTwoFactorForm() {
  const [state, action] = useActionState(disableTwoFactorAction, {});
  return (
    <form action={action} className="flex max-w-[400px] flex-col gap-4" noValidate>
      <FormMessage error={state.error} message={state.message} />
      <Field id="disable-password" label="Password" error={state.fields?.password}>
        <PasswordInput id="disable-password" name="password" autoComplete="current-password" {...errProps("disable-password", state.fields?.password)} />
      </Field>
      <Button type="submit" variant="destructive" className="self-start">
        Turn off two-step sign-in
      </Button>
    </form>
  );
}

/** Rough browser + OS from the user agent; enough to recognise a device. */
function deviceName(ua: string | null) {
  if (!ua) return "Unknown device";
  const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const os = /Windows/.test(ua) ? "Windows" : /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Mac OS/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "";
  return os ? `${browser} on ${os}` : browser;
}

type SessionRow = { id: string; userAgent: string | null; updatedAt: string; current: boolean };

export function SessionList({ sessions }: { sessions: SessionRow[] }) {
  const [revokeState, revoke] = useActionState(revokeSessionAction, {});
  const [othersState, revokeOthers] = useActionState(revokeOtherSessionsAction, {});
  const others = sessions.filter((s) => !s.current).length;
  return (
    <div className="flex flex-col gap-4">
      <FormMessage error={revokeState.error ?? othersState.error} message={revokeState.message ?? othersState.message} />
      <ul className="divide-y divide-hairline rounded-card border border-hairline bg-surface">
        {sessions.map((s) => (
          <li key={s.id} className="flex items-center gap-3 px-5 py-3">
            <Monitor className="size-4 shrink-0 text-fg-3" strokeWidth={1.5} aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm">
                {deviceName(s.userAgent)}
                {s.current ? <span className="ml-2 text-xs text-approved">This device</span> : null}
              </p>
              <p className="font-mono text-xs text-fg-3">
                Last active {formatDate(s.updatedAt)}, {formatTime(s.updatedAt)}
              </p>
            </div>
            {!s.current ? (
              <form action={revoke}>
                <input type="hidden" name="sessionId" value={s.id} />
                <Button type="submit" variant="ghost" size="sm">
                  Sign out
                </Button>
              </form>
            ) : null}
          </li>
        ))}
      </ul>
      {others > 0 ? (
        <form action={revokeOthers}>
          <SubmitButton className="w-auto">Sign out all other devices</SubmitButton>
        </form>
      ) : null}
    </div>
  );
}
