"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle, DialogTrigger, DialogClose } from "@/components/ui/dialog";
import { Field, Textarea } from "@/components/ui/input";
import { FormMessage, SubmitButton, errProps } from "@/components/auth/form-bits";
import { cancelBookingAction } from "@/server/actions/booking";

export function CancelBookingDialog({ bookingId, code }: { bookingId: string; code: string }) {
  const [state, action] = useActionState(cancelBookingAction, {});
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="destructive">Cancel booking</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Cancel {code}?</DialogTitle>
        <DialogDescription>The time becomes free for others straight away. This cannot be undone.</DialogDescription>
        {state.message ? (
          <div className="mt-4 flex flex-col gap-4">
            <FormMessage message={state.message} />
            <DialogClose asChild>
              <Button variant="secondary" className="self-end">
                Close
              </Button>
            </DialogClose>
          </div>
        ) : (
          <form action={action} className="mt-4 flex flex-col gap-4" noValidate>
            <FormMessage error={state.error} />
            <input type="hidden" name="bookingId" value={bookingId} />
            <Field id="reason" label="Reason" hint="At least 10 characters, e.g. Event postponed by the club" error={state.fields?.reason}>
              <Textarea id="reason" name="reason" maxLength={500} {...errProps("reason", state.fields?.reason)} />
            </Field>
            <DialogFooter className="mt-2">
              <DialogClose asChild>
                <Button type="button" variant="secondary">
                  Keep booking
                </Button>
              </DialogClose>
              <SubmitButton className="bg-rejected hover:bg-rejected/90">Cancel booking</SubmitButton>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
