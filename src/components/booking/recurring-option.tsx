"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Lock } from "lucide-react";
import { NativeSelect } from "@/components/ui/input";
import { formatDate } from "@/lib/format";
import { previewSeriesAction } from "@/server/actions/booking";

type Preview = Awaited<ReturnType<typeof previewSeriesAction>>;

/** "Repeat weekly" with a per-week free/clash list; unticked free weeks are skipped. Clashing weeks are never booked. */
export function RecurringOption({ roomId, startIso, endIso, attendees, maxWeeks }: { roomId: string; startIso?: string; endIso?: string; attendees: number; maxWeeks: number }) {
  const [repeat, setRepeat] = useState(false);
  const [weeks, setWeeks] = useState(Math.min(4, maxWeeks));
  const [skip, setSkip] = useState<string[]>([]);
  const [preview, setPreview] = useState<{ key: string; data: Preview } | null>(null);
  const key = `${startIso}|${endIso}|${attendees}|${weeks}`;

  useEffect(() => {
    if (!repeat || !startIso || !endIso) return;
    const t = setTimeout(async () => {
      const data = await previewSeriesAction({ roomId, start: startIso, end: endIso, attendees, weeks });
      setPreview({ key: `${startIso}|${endIso}|${attendees}|${weeks}`, data });
    }, 300);
    return () => clearTimeout(t);
  }, [repeat, roomId, startIso, endIso, attendees, weeks]);

  const current = preview?.key === key ? preview.data : null;
  const free = current?.weeks.filter((w) => w.status === "free" && !skip.includes(w.date)).length ?? 0;

  return (
    <section className="flex flex-col gap-3 rounded-card border border-hairline bg-surface p-4">
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="repeat" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} className="accent-[var(--accent)]" />
        Repeat every week at this time
      </label>
      {repeat ? (
        <>
          <div className="flex items-center gap-2 text-[13px]">
            <span className="text-fg-2">For</span>
            <NativeSelect name="weeks" value={weeks} onChange={(e) => setWeeks(Number(e.target.value))} className="w-24 font-mono" aria-label="Number of weeks">
              {Array.from({ length: maxWeeks - 1 }, (_, i) => i + 2).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </NativeSelect>
            <span className="text-fg-2">weeks · counts as one booking toward your limit</span>
          </div>
          {skip.map((d) => (
            <input key={d} type="hidden" name="skipDates" value={d} />
          ))}
          {!current ? (
            <p className="text-[13px] text-fg-3">Checking each week…</p>
          ) : (
            <ul className="flex flex-col divide-y divide-hairline">
              {current.weeks.map((w) => (
                <li key={w.date} className="flex items-center justify-between gap-3 py-2 text-[13px]">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      disabled={w.status !== "free"}
                      checked={w.status === "free" && !skip.includes(w.date)}
                      onChange={(e) => setSkip((s) => (e.target.checked ? s.filter((x) => x !== w.date) : [...s, w.date]))}
                      className="accent-[var(--accent)]"
                    />
                    <span className="font-mono">{formatDate(w.start)}</span>
                  </label>
                  {w.status === "free" ? (
                    <span className="inline-flex items-center gap-1 text-approved">
                      <CheckCircle2 className="size-3.5" aria-hidden />
                      Free
                    </span>
                  ) : w.status === "clash" ? (
                    <span className="inline-flex items-center gap-1 text-conflict">
                      <AlertTriangle className="size-3.5" aria-hidden />
                      {w.note}, skipped
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-fg-3">
                      <Lock className="size-3.5" aria-hidden />
                      {w.note}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
          {current ? <p className="text-[13px] text-fg-2"><span className="font-mono">{free}</span> week{free === 1 ? "" : "s"} will be requested. Staff can approve them all at once.</p> : null}
        </>
      ) : null}
    </section>
  );
}
