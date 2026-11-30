"use client";

import { useActionState } from "react";
import { CheckCircle2, FlaskConical, RotateCcw, ShieldCheck, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/auth/form-bits";
import { formatDate, formatRange } from "@/lib/format";
import { raceResetAction, raceRunAction, verifyAuditAction, type AdminState } from "@/server/actions/admin";

export function VerifyAuditButton() {
  const [state, action, pending] = useActionState<AdminState, FormData>(verifyAuditAction, {});
  const r = state.data as { ok: boolean; checked: number; brokenAtSeq?: number } | undefined;
  return (
    <form action={action} className="flex flex-wrap items-center gap-3">
      <Button type="submit" variant="secondary" loading={pending}>
        <ShieldCheck aria-hidden />
        Verify integrity
      </Button>
      {r ? (
        r.ok ? (
          <p className="flex items-center gap-1.5 text-sm text-approved" role="status">
            <CheckCircle2 className="size-4" aria-hidden />
            Chain intact · <span className="font-mono">{r.checked.toLocaleString("en-US")}</span> entries checked
          </p>
        ) : (
          <p className="flex items-center gap-1.5 text-sm text-rejected" role="alert">
            <XCircle className="size-4" aria-hidden />
            Broken at entry <span className="font-mono">#{r.brokenAtSeq}</span>
          </p>
        )
      ) : null}
      <FormMessage error={state.error} />
    </form>
  );
}

type RaceResult = {
  summary: { created: number; rejected: number; errors: number; totalMs: number; slot: { start: string; end: string; room: string } };
  rows: { i: number; outcome: "created" | "rejected" | "error"; ms: number }[];
};

/** Race Lab: 20 parallel requests for one slot; the exclusion constraint lets exactly one through. */
export function RaceLab() {
  const [state, run, running] = useActionState<AdminState, FormData>(raceRunAction, {});
  const [resetState, reset, resetting] = useActionState<AdminState, FormData>(raceResetAction, {});
  const r = state.data as RaceResult | undefined;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap gap-3">
        <form action={run}>
          <Button type="submit" size="lg" loading={running}>
            <FlaskConical aria-hidden />
            Fire 20 simultaneous requests
          </Button>
        </form>
        <form action={reset}>
          <Button type="submit" size="lg" variant="secondary" loading={resetting}>
            <RotateCcw aria-hidden />
            Reset demo room
          </Button>
        </form>
      </div>
      <FormMessage error={state.error ?? resetState.error} message={resetState.message} />
      {r ? (
        <section className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-card border border-hairline bg-surface p-5">
              <p className="text-[13px] text-fg-2">Created</p>
              <p className="mt-2 font-mono text-[28px] leading-7 text-approved">{r.summary.created}</p>
            </div>
            <div className="rounded-card border border-hairline bg-surface p-5">
              <p className="text-[13px] text-fg-2">Rejected by the database</p>
              <p className="mt-2 font-mono text-[28px] leading-7">{r.summary.rejected}</p>
            </div>
            <div className="rounded-card border border-hairline bg-surface p-5">
              <p className="text-[13px] text-fg-2">Total time</p>
              <p className="mt-2 font-mono text-[28px] leading-7">{r.summary.totalMs} ms</p>
            </div>
          </div>
          <p className="text-[13px] text-fg-2">
            Slot: <span className="font-mono">{r.summary.slot.room}, {formatDate(r.summary.slot.start)}, {formatRange(r.summary.slot.start, r.summary.slot.end)}</span>.
            {r.summary.created === 1 ? " Exactly one request got the room; every other insert hit the exclusion constraint (error 23P01)." : r.summary.created === 0 ? " The slot was already taken: reset the demo room and run again." : ""}
          </p>
          <div className="overflow-x-auto rounded-card border border-hairline bg-surface">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-raised text-fg-2">
                <tr>
                  <th className="px-4 py-2 font-medium">Request</th>
                  <th className="px-4 py-2 font-medium">Result</th>
                  <th className="px-4 py-2 text-right font-medium">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {r.rows.map((row) => (
                  <tr key={row.i}>
                    <td className="px-4 py-2 font-mono">#{row.i}</td>
                    <td className={row.outcome === "created" ? "px-4 py-2 font-medium text-approved" : row.outcome === "rejected" ? "px-4 py-2 text-fg-2" : "px-4 py-2 text-rejected"}>
                      {row.outcome === "created" ? "Created" : row.outcome === "rejected" ? "Rejected by database (23P01)" : "Error"}
                    </td>
                    <td className="px-4 py-2 text-right font-mono">{row.ms} ms</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
