import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";
import { PageHeader } from "@/components/ui/misc";
import { RoomPlate } from "@/components/ui/room-plate";
import { StatTile } from "@/components/admin/stat-tile";
import { CountBars } from "@/components/admin/charts";
import { cn } from "@/lib/utils";
import { requireStaff } from "@/server/auth/session";
import { analytics, RANGES, type Range } from "@/server/services/analytics.service";

export const metadata: Metadata = { title: "Analytics" };

// Sequential single-hue ramp: --chart mixed into the raised surface in fixed steps (lightness stays monotonic).
const STEPS = [0, 15, 35, 60, 85, 100];
const cellColor = (v: number, max: number) => {
  if (!v || !max) return "var(--surface-raised)";
  const step = STEPS[Math.min(STEPS.length - 1, Math.max(1, Math.ceil((v / max) * (STEPS.length - 1))))];
  return `color-mix(in oklab, var(--chart) ${step}%, var(--surface-raised))`;
};
const hours = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60 ? `${m % 60} min` : ""}`.trim());

function Csv({ table, range }: { table: string; range: number }) {
  return (
    <a href={`/api/v1/admin/analytics?range=${range}&format=csv&table=${table}`} className="inline-flex items-center gap-1 text-xs text-fg-2 underline-offset-4 hover:text-fg hover:underline" download>
      <Download className="size-3.5" aria-hidden />
      CSV
    </a>
  );
}

function Ranked({ title, data, table, range }: { title: string; data: { label: string; value: number }[]; table: string; range: number }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <section className="rounded-card border border-hairline bg-surface p-5">
      <div className="mb-3 flex items-baseline justify-between">
        <h3 className="text-sm font-medium">{title}</h3>
        <Csv table={table} range={range} />
      </div>
      {data.length ? (
        <ul className="flex flex-col gap-2.5">
          {data.map((d) => (
            <li key={d.label} className="grid grid-cols-[110px_1fr_36px] items-center gap-3 text-[13px]" title={`${d.label}: ${d.value} bookings`}>
              <span className="truncate text-fg-2">{d.label}</span>
              <span className="h-2 rounded-full bg-raised">
                <span className="block h-2 rounded-full bg-chart" style={{ width: `${(d.value / max) * 100}%` }} />
              </span>
              <span className="text-right font-mono">{d.value}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[13px] text-fg-3">No bookings in this range</p>
      )}
    </section>
  );
}

export default async function AnalyticsPage({ searchParams }: PageProps<"/admin/analytics">) {
  const u = await requireStaff({ path: "/admin/analytics" });
  const sp = await searchParams;
  const range = (RANGES.find((r) => String(r) === String(sp.range ?? "").replace("d", "")) ?? 30) as Range;
  const a = await analytics(u, range);
  const max = Math.max(0, ...a.heatmap.rows.flatMap((r) => r.cells));

  return (
    <>
      <PageHeader title="Analytics" description={`Bookings starting in the last ${range} days · ${a.total} total`} />
      <div className="mb-6 flex rounded-control border border-hairline p-0.5 sm:w-fit" role="group" aria-label="Range">
        {RANGES.map((r) => (
          <Link key={r} href={`/admin/analytics?range=${r}`} aria-current={r === range ? "page" : undefined} className={cn("rounded-[6px] px-3 py-1 text-[13px]", r === range ? "bg-raised font-medium" : "text-fg-2 hover:text-fg")}>
            {r} days
          </Link>
        ))}
      </div>

      <section className="rounded-panel border border-hairline bg-surface p-5">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <h2 className="text-base font-medium">When rooms are used</h2>
            <p className="text-[13px] text-fg-2">Booked minutes per room and hour of day (approved and completed bookings)</p>
          </div>
          <Csv table="heatmap" range={range} />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-separate" style={{ borderSpacing: 2 }}>
            <thead>
              <tr>
                <th className="w-24" />
                {a.heatmap.hours.map((h) => (
                  <th key={h} scope="col" className="font-mono text-xs font-normal text-fg-3">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {a.heatmap.rows.map((r) => (
                <tr key={r.room}>
                  <th scope="row" className="pr-2 text-left">
                    <RoomPlate code={r.room} />
                  </th>
                  {r.cells.map((v, i) => (
                    <td key={i} className="h-7 rounded-[4px]" style={{ background: cellColor(v, max) }} title={`${r.room}, ${a.heatmap.hours[i]}:00: ${v} booked minutes`}>
                      <span className="sr-only">{v} minutes</span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-3 flex items-center gap-2 text-xs text-fg-3" aria-hidden>
          Less
          {STEPS.map((s) => (
            <span key={s} className="h-3 w-5 rounded-[3px]" style={{ background: s ? `color-mix(in oklab, var(--chart) ${s}%, var(--surface-raised))` : "var(--surface-raised)" }} />
          ))}
          More
        </div>
      </section>

      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Approval rate" value={a.approvalRate === null ? "—" : `${a.approvalRate}%`} change="Approved of all decided requests" />
        <StatTile label="Median decision time" value={a.medianDecisionMin === null ? "—" : hours(a.medianDecisionMin)} change="From request to approve or reject" />
        <StatTile label="Cancellation rate" value={a.cancellationRate === null ? "—" : `${a.cancellationRate}%`} change="Cancelled by the requester" />
        <StatTile label="Busiest room" value={a.utilisation[0]?.room ?? "—"} change={a.utilisation[0] ? `${a.utilisation[0].pct}% of open hours booked` : undefined} />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Ranked title="By room type" data={a.byType} table="type" range={range} />
        <Ranked title="By requester role" data={a.byRole} table="role" range={range} />
        <Ranked title="By purpose" data={a.byPurpose} table="purpose" range={range} />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[2fr_1fr]">
        <section className="rounded-card border border-hairline bg-surface p-5">
          <div className="mb-3 flex items-baseline justify-between">
            <h3 className="text-sm font-medium">Bookings by start hour</h3>
            <Csv table="hours" range={range} />
          </div>
          <CountBars data={a.peakHours} unit="bookings" />
        </section>
        <section className="rounded-card border border-hairline bg-surface p-5">
          <h3 className="mb-3 text-sm font-medium">Room utilisation</h3>
          <table className="w-full text-[13px]">
            <tbody className="divide-y divide-hairline">
              {a.utilisation.slice(0, 8).map((r) => (
                <tr key={r.room}>
                  <td className="py-1.5">
                    <RoomPlate code={r.room} />
                  </td>
                  <td className="py-1.5 text-right font-mono">{r.pct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-3">
            <Csv table="utilisation" range={range} />
          </div>
        </section>
      </div>
    </>
  );
}
