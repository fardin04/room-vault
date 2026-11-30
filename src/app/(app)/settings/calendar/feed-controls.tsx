"use client";

import { useActionState, useState } from "react";
import { Copy, Link2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/auth/form-bits";
import { revokeFeedAction, rotateFeedAction, type FeedState } from "@/server/actions/calendar";

export function FeedControls({ active }: { active: boolean }) {
  const [state, rotate, rotating] = useActionState<FeedState, FormData>(rotateFeedAction, {});
  const [revokeState, revoke, revoking] = useActionState<FeedState, FormData>(revokeFeedAction, {});
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-col gap-4">
      {state.url ? (
        <div className="flex flex-col gap-2">
          <p className="text-[13px] text-fg-2">Your feed link (shown only now):</p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="max-w-full break-all rounded-control border border-hairline bg-raised px-3 py-2 font-mono text-xs">{state.url}</code>
            <Button type="button" size="sm" variant="secondary" onClick={() => navigator.clipboard.writeText(state.url!).then(() => setCopied(true))}>
              <Copy aria-hidden />
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
        </div>
      ) : null}
      <FormMessage error={state.error ?? revokeState.error} message={revokeState.message} />
      <div className="flex flex-wrap gap-3">
        <form action={rotate}>
          <Button type="submit" loading={rotating}>
            {active || state.url ? <RotateCcw aria-hidden /> : <Link2 aria-hidden />}
            {active || state.url ? "Make a new link" : "Create feed link"}
          </Button>
        </form>
        {active || state.url ? (
          <form action={revoke}>
            <Button type="submit" variant="destructive" loading={revoking}>
              Turn off feed
            </Button>
          </form>
        ) : null}
      </div>
    </div>
  );
}
