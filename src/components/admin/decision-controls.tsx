"use client";

import { useActionState, useEffect, useRef } from "react";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Keycap } from "@/components/ui/misc";
import { FormMessage, SubmitButton, errProps } from "@/components/auth/form-bits";
import { approveAction, rejectAction, revokeAction, seriesDecisionAction, type AdminState } from "@/server/actions/admin";

/** Inline approve + reject. With `keyboard`, A and R act when the row (or anything in it) has focus. */
export function DecisionControls({ bookingId, version, code, keyboard }: { bookingId: string; version: number; code: string; keyboard?: boolean }) {
  const [state, approve, approving] = useActionState<AdminState, FormData>(approveAction, {});
  const approveForm = useRef<HTMLFormElement>(null);
  const rejectTrigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!keyboard) return;
    const row = approveForm.current?.closest("[data-request-row]");
    if (!row) return;
    const onKey = (e: Event) => {
      const k = (e as KeyboardEvent).key.toLowerCase();
      const target = e.target as HTMLElement;
      if (target.closest("input, textarea, select, [role=dialog]")) return;
      if (k === "a") approveForm.current?.requestSubmit();
      if (k === "r") rejectTrigger.current?.click();
    };
    row.addEventListener("keydown", onKey);
    return () => row.removeEventListener("keydown", onKey);
  }, [keyboard]);

  if (state.message) return <p className="text-[13px] text-approved">{state.message}</p>;
  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex items-center gap-2">
        <form ref={approveForm} action={approve}>
          <input type="hidden" name="bookingId" value={bookingId} />
          <input type="hidden" name="version" value={version} />
          <Button type="submit" size="sm" loading={approving} aria-keyshortcuts={keyboard ? "A" : undefined}>
            <Check aria-hidden />
            Approve
            {keyboard ? <Keycap className="ml-1 border-accent-fg/30 bg-transparent text-accent-fg">A</Keycap> : null}
          </Button>
        </form>
        <RejectDialog bookingId={bookingId} version={version} code={code} triggerRef={rejectTrigger} keyboard={keyboard} />
      </div>
      {state.error ? <p className="max-w-64 text-right text-xs text-rejected">{state.error}</p> : null}
    </div>
  );
}

function RejectDialog({ bookingId, version, code, triggerRef, keyboard }: { bookingId: string; version: number; code: string; triggerRef?: React.Ref<HTMLButtonElement>; keyboard?: boolean }) {
  const [state, action] = useActionState<AdminState, FormData>(rejectAction, {});
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button ref={triggerRef} size="sm" variant="destructive" aria-keyshortcuts={keyboard ? "R" : undefined}>
          <X aria-hidden />
          Reject
          {keyboard ? <Keycap className="ml-1">R</Keycap> : null}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Reject {code}</DialogTitle>
        <DialogDescription>The requester gets your reason and a list of free alternatives.</DialogDescription>
        {state.message ? (
          <FormMessage message={state.message} />
        ) : (
          <form action={action} className="mt-4 flex flex-col gap-4" noValidate>
            <FormMessage error={state.error && !state.fields ? state.error : undefined} />
            <input type="hidden" name="bookingId" value={bookingId} />
            <input type="hidden" name="version" value={version} />
            <Field id={`reason-${bookingId}`} label="Reason" hint="At least 10 characters" error={state.fields?.reason}>
              <Textarea id={`reason-${bookingId}`} name="reason" maxLength={500} autoFocus {...errProps(`reason-${bookingId}`, state.fields?.reason)} />
            </Field>
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="secondary">
                  Back
                </Button>
              </DialogClose>
              <SubmitButton className="bg-rejected hover:bg-rejected/90">Reject request</SubmitButton>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Revoke an approved booking. Under 1 hour before start the room code must be typed (emergency revoke). */
export function RevokeDialog({ bookingId, code, roomCode, emergency }: { bookingId: string; code: string; roomCode: string; emergency: boolean }) {
  const [state, action] = useActionState<AdminState, FormData>(revokeAction, {});
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="destructive">{emergency ? "Emergency revoke" : "Revoke"}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>{emergency ? `Emergency revoke ${code}` : `Revoke ${code}`}</DialogTitle>
        <DialogDescription>
          {emergency ? "It starts within the hour. The requester gets an urgent email straight away." : "The requester is notified with your reason. The time becomes free."}
        </DialogDescription>
        {state.message ? (
          <FormMessage message={state.message} />
        ) : (
          <form action={action} className="mt-4 flex flex-col gap-4" noValidate>
            <FormMessage error={state.error && !state.fields ? state.error : undefined} />
            <input type="hidden" name="bookingId" value={bookingId} />
            <Field id="revoke-reason" label="Reason" hint="At least 10 characters" error={state.fields?.reason}>
              <Textarea id="revoke-reason" name="reason" maxLength={500} {...errProps("revoke-reason", state.fields?.reason)} />
            </Field>
            {emergency ? (
              <Field id="confirm-code" label={`Type the room code ${roomCode} to confirm`} error={state.fields?.emergencyConfirmCode}>
                <Input id="confirm-code" name="emergencyConfirmCode" autoComplete="off" className="font-mono" {...errProps("confirm-code", state.fields?.emergencyConfirmCode)} />
              </Field>
            ) : null}
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="secondary">
                  Back
                </Button>
              </DialogClose>
              <SubmitButton className="bg-rejected hover:bg-rejected/90">{emergency ? "Revoke now" : "Revoke booking"}</SubmitButton>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function SeriesControls({ seriesId, weeks }: { seriesId: string; weeks: number }) {
  const [state, action] = useActionState<AdminState, FormData>(seriesDecisionAction, {});
  if (state.message) return <p className="text-[13px] text-approved">{state.message}</p>;
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="seriesId" value={seriesId} />
      <span className="text-[13px] text-fg-2">Weekly series · {weeks} pending</span>
      <Button type="submit" name="decision" value="approved" size="sm" variant="secondary">
        Approve all weeks
      </Button>
      {state.error ? <span className="text-xs text-rejected">{state.error}</span> : null}
    </form>
  );
}
