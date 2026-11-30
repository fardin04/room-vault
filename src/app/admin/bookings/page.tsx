import type { Metadata } from "next";
import Link from "next/link";
import { CalendarPlus, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/misc";
import { RoomPlate } from "@/components/ui/room-plate";
import { StatusPill } from "@/components/ui/status-pill";
import { DayTimeline } from "@/components/booking/day-timeline";
import { formatDate, formatRange, minuteOfDay } from "@/lib/format";
import { cn } from "@/lib/utils";
import { isoDateKey } from "@/lib/validation/booking";
import { requireStaff } from "@/server/auth/session";
import { calendar } from "@/server/services/admin-view.service";
import { todayKey } from "@/server/services/room.service";

export const metadata: Metadata = { title: "Calendar" };

const shift = (key: string, d: number) => new Date(Date.parse(`${key}T12:00:00+06:00`) + d * 86400000).toISOString().slice(0, 10);
const keyOf = (d: Date) => new Date(d.getTime() + 6 * 3600000).toISOString().slice(0, 10);

export default async function AdminCalendarPage({ searchParams }: PageProps<"/admin/bookings">) {
  const u = await requireStaff({ path: "/admin/bookings" });
  const sp = await searchParams;
  const dateKey = isoDateKey.safeParse(sp.date).data ?? todayKey();
  const view = sp.view === "week" ? "week" : "day";
  const { rows, rooms } = await calendar(u, dateKey, view);
  const dayStart = new Date(`${dateKey}T00:00:00+06:00`).getTime();
  const clamp = (d: Date) => (d.getTime() < dayStart ? 0 : minuteOfDay(d) || 1440);
  const step = view === "week" ? 7 : 1;
  const link = (k: string, v: string) => `/admin/bookings?${new URLSearchParams({ date: dateKey, view, [k]: v })}`;
  const days = Array.from({ length: 7 }, (_, i) => shift(dateKey, i));

  return (
    <>
      <PageHeader
        title="Calendar"
        actions={
          <Button asChild>
            <Link href={`/admin/bookings/new?date=${dateKey}`}>
              <CalendarPlus aria-hidden />
              Direct booking
            </Link>
          </Button>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button asChild variant="ghost" size="icon" aria-label="Earlier">
          <Link href={link("date", shift(dateKey, -step))}>
            <ChevronLeft />
          </Link>
        </Button>
        <h2 className="min-w-48 text-center text-base font-medium">
          {view === "week" ? `${formatDate(`${dateKey}T12:00:00+06:00`)} – ${formatDate(`${shift(dateKey, 6)}T12:00:00+06:00`)}` : formatDate(`${dateKey}T12:00:00+06:00`)}
        </h2>
        <Button asChild variant="ghost" size="icon" aria-label="Later">
          <Link href={link("date", shift(dateKey, step))}>
            <ChevronRight />
          </Link>
        </Button>
        <div className="ml-auto flex rounded-control border border-hairline p-0.5">
          {(["day", "week"] as const).map((v) => (
            <Link key={v} href={link("view", v)} className={cn("rounded-[6px] px-3 py-1 text-[13px]", view === v ? "bg-raised font-medium" : "text-fg-2 hover:text-fg")}>
              {v === "day" ? "Day" : "Week"}
            </Link>
          ))}
        </div>
      </div>

      {view === "day" ? (
        <div className="rounded-panel border border-hairline bg-surface p-4">
          <DayTimeline
            rows={rooms.map((r) => ({
              id: r.id,
              code: r.code,
              blocks: rows.filter((b) => b.roomId === r.id).map((b) => ({ start: clamp(b.startAt), end: clamp(b.endAt), status: b.status as "pending" | "approved", label: b.title })),
            }))}
            now={dateKey === todayKey() ? minuteOfDay(new Date()) : undefined}
            labelStep={1}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {days.map((k) => {
            const list = rows.filter((b) => keyOf(b.startAt) === k);
            return (
              <section key={k}>
                <h3 className="mb-2 text-sm font-medium">
                  {formatDate(`${k}T12:00:00+06:00`)} <span className="font-mono text-xs text-fg-3">· {list.length}</span>
                </h3>
                {list.length ? (
                  <ul className="divide-y divide-hairline rounded-card border border-hairline bg-surface">
                    {list.map((b) => (
                      <li key={b.id}>
                        <Link href={`/admin/requests/${b.id}`} className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 hover:bg-raised/60">
                          <span className="flex items-center gap-3">
                            <span className="w-40 font-mono text-[13px]">{formatRange(b.startAt, b.endAt, false)}</span>
                            <RoomPlate code={b.roomCode} />
                            <span className="text-[13px]">{b.title}</span>
                          </span>
                          <StatusPill status={b.status} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[13px] text-fg-3">Nothing booked</p>
                )}
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
