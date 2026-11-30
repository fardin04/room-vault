"use client";

import { useState } from "react";
import { Popover } from "radix-ui";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { FEATURE_LABEL, ROOM_FEATURES } from "@/lib/validation/booking";

type Feature = (typeof ROOM_FEATURES)[number];

/** Multi-select for equipment. Submits one `features=a,b` field so the GET form keeps every filter in the URL. */
export function FeaturePicker({ id, initial }: { id: string; initial: Feature[] }) {
  const [picked, setPicked] = useState<Feature[]>(initial);
  const toggle = (f: Feature) => setPicked((p) => (p.includes(f) ? p.filter((x) => x !== f) : [...p, f]));
  const summary = picked.length === 0 ? "Anything" : picked.length === 1 ? FEATURE_LABEL[picked[0]] : `${FEATURE_LABEL[picked[0]]} +${picked.length - 1}`;

  return (
    <>
      <input type="hidden" name="features" value={picked.join(",")} />
      <Popover.Root>
        <Popover.Trigger
          id={id}
          className="flex h-9 w-44 items-center justify-between gap-2 rounded-control border border-hairline-strong bg-surface px-3 text-left text-sm text-fg transition-colors hover:border-fg-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <span className="truncate">{summary}</span>
          <ChevronDown className="size-4 shrink-0 text-fg-3" strokeWidth={1.5} aria-hidden />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content align="start" sideOffset={6} className="z-50 w-56 rounded-card border border-hairline bg-surface p-1 shadow-float">
            <div role="group" aria-label="Equipment the room needs">
              {ROOM_FEATURES.map((f) => {
                const on = picked.includes(f);
                return (
                  <button
                    key={f}
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    onClick={() => toggle(f)}
                    className="flex h-8 w-full items-center gap-2 rounded-control px-2 text-sm hover:bg-raised"
                  >
                    <span className={cn("flex size-4 items-center justify-center rounded-[4px] border", on ? "border-accent bg-accent text-accent-fg" : "border-hairline-strong")} aria-hidden>
                      {on ? <Check className="size-3" strokeWidth={2.5} /> : null}
                    </span>
                    {FEATURE_LABEL[f]}
                  </button>
                );
              })}
            </div>
            {picked.length ? (
              <button type="button" onClick={() => setPicked([])} className="mt-1 h-8 w-full rounded-control border-t border-hairline px-2 text-left text-[13px] text-fg-2 hover:text-fg">
                Clear selection
              </button>
            ) : null}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </>
  );
}
