"use client";

import { useState, useTransition } from "react";
import { Check, Copy, Lightbulb } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/misc";
import { FormMessage } from "@/components/auth/form-bits";
import { formatDate, formatRange } from "@/lib/format";
import { adviseAction, type AdviceState } from "@/server/actions/ai";

type Slot = { start: string; end: string; presence: number };

function PresenceRow({ slot, tag, lead }: { slot: Slot; tag: string; lead?: boolean }) {
  return (
    <li className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 py-2.5">
      <p className="text-sm">
        {formatDate(slot.start)}, {formatRange(slot.start, slot.end)}
        <span className="ml-2 text-xs text-fg-3">{tag}</span>
      </p>
      <p className="font-mono text-[13px] tabular-nums">{slot.presence}%</p>
      <div className="col-span-2 h-1.5 overflow-hidden rounded-full bg-bg-deep" aria-hidden>
        <div className={lead ? "h-full rounded-full bg-chart" : "h-full rounded-full bg-fg-3/50"} style={{ width: `${Math.max(slot.presence, 2)}%` }} />
      </div>
    </li>
  );
}

/** On-demand slot advice for one request. The admin reads it and contacts the requester however they like. */
export function AiAdvisor({ bookingId }: { bookingId: string }) {
  const [state, setState] = useState<AdviceState>({});
  const [running, start] = useTransition();
  const [copied, setCopied] = useState(false);
  const a = state.advice;

  const run = () =>
    start(async () => {
      setCopied(false);
      setState(await adviseAction(bookingId));
    });
  const copy = async () => {
    if (!a) return;
    await navigator.clipboard.writeText(a.advice);
    setCopied(true);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="secondary" onClick={run} loading={running}>
          <Lightbulb aria-hidden />
          {a ? "Run again" : "Check with AI"}
        </Button>
        <p className="text-[13px] text-fg-2">Ranks free, allowed times by how many students are expected on campus.</p>
      </div>
      <FormMessage error={state.error} />

      {running && !a ? (
        <div className="flex flex-col gap-2" aria-busy="true">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      ) : null}

      {a ? (
        <div className="flex flex-col gap-4" aria-live="polite">
          <ul className="divide-y divide-hairline rounded-card border border-hairline bg-surface px-4">
            <PresenceRow slot={a.requested} tag="Requested" />
            {a.suggestions.map((s, i) => (
              <PresenceRow key={s.start} slot={s} tag={i === 0 ? "Best free time" : "Free"} lead={i === 0} />
            ))}
          </ul>
          {!a.suggestions.length ? <p className="text-[13px] text-fg-2">No free, allowed time found nearby for this room and length.</p> : null}

          <div className="rounded-card border border-hairline bg-surface p-4">
            <p className="whitespace-pre-line text-sm leading-6">{a.advice}</p>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-fg-3">
                {a.source === "ai" ? "Written by Gemini" : "Template (AI not available)"} · {a.dataSource} · nothing is sent to the requester
              </p>
              <Button type="button" variant="ghost" size="sm" onClick={copy}>
                {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
                {copied ? "Copied" : "Copy text"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
