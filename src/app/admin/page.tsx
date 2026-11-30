import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { RoomPlate } from "@/components/ui/room-plate";
import { StatTile } from "@/components/admin/stat-tile";
import { DayTimeline } from "@/components/booking/day-timeline";
import { minuteOfDay, formatDate, formatRange } from "@/lib/format";
import { requireStaff } from "@/server/auth/session";
import { overview } from "@/server/services/admin-view.service";

export const metadata: Metadata = { title: "Requests today" };

const startsIn = (d: Date, now: number) => {
  const m = Math.round((d.getTime() - now) / 60000);
  return m < 60 ? `${m} min` : m < 48 * 60 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} days`;
};

export default async function AdminOverviewPage() {
  const u = await requireStaff({ path: "/admin" });
  const o = await overview(u);
  const now = new Date().getTime(); // per-request server render
  const dayStart = new Date(`${o.dateKey}T00:00:00+06:00`).getTime();
  const clamp = (d: Date) => (d.getTime() < dayStart ? 0 : minuteOfDay(d) || 24 * 60);

  return (
    <>
      <PageHeader title="Requests today" description={formatDate(new Date())} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Pending" value={o.kpis.pending} />
        <StatTile label="Starting within 6 hours" value={o.kpis.startingSoon} change="Pending requests that need a decision soon" />
        <StatTile label="Approved today" value={o.kpis.approvedToday} />
        <StatTile label="Rooms in use now" value={o.kpis.roomsInUse} change={`of ${o.rooms.length} rooms`} />
      </div>

      <div className="mt-10 grid gap-8 xl:grid-cols-[1fr_360px]">
        <section className="min-w-0">
          <h2 className="mb-3 text-base font-medium">Today&apos;s rooms</h2>
          <div className="rounded-panel border border-hairline bg-surface p-4">
            <DayTimeline
              rows={o.rooms.map((r) => ({
                id: r.id,
                code: r.code,
                blocks: o.today.filter((b) => b.roomId === r.id).map((b) => ({ start: clamp(b.startAt), end: clamp(b.endAt), status: b.status as "pending" | "approved", label: b.title })),
              }))}
              now={minuteOfDay(new Date())}
              labelStep={1}
            />
          </div>
        </section>
        <section>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-base font-medium">Next to decide</h2>
            <Link href="/admin/requests" className="text-[13px] text-fg-2 underline-offset-4 hover:text-fg hover:underline">
              All requests
            </Link>
          </div>
          {o.urgent.length ? (
            <ul className="divide-y divide-hairline rounded-card border border-hairline bg-surface">
              {o.urgent.map((r) => (
                <li key={r.booking.id}>
                  <Link href={`/admin/requests/${r.booking.id}`} className="flex flex-col gap-1 px-4 py-3 transition-colors hover:bg-raised/60">
                    <span className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2">
                        <RoomPlate code={r.roomCode} />
                        <span className="truncate text-[13px]">{r.booking.title}</span>
                      </span>
                      <span className={r.booking.startAt.getTime() - now < 6 * 3600000 ? "shrink-0 text-xs font-medium text-pending" : "shrink-0 text-xs text-fg-3"}>
                        in {startsIn(r.booking.startAt, now)}
                      </span>
                    </span>
                    <span className="font-mono text-xs text-fg-2">
                      {formatDate(r.booking.startAt)} · {formatRange(r.booking.startAt, r.booking.endAt)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={ClipboardList} text="No requests waiting" />
          )}
        </section>
      </div>
    </>
  );
}
