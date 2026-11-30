import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, NativeSelect } from "@/components/ui/input";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { RoomPlate } from "@/components/ui/room-plate";
import { StatusPill } from "@/components/ui/status-pill";
import { formatDate, formatRange } from "@/lib/format";
import { requireUser } from "@/server/auth/session";
import { listMine } from "@/server/services/booking.service";
import { todayKey } from "@/server/services/room.service";

export const metadata: Metadata = { title: "Today" };

export default async function DashboardPage() {
  const u = await requireUser();
  const [upcoming, pending] = await Promise.all([listMine(u, "upcoming", 1), listMine(u, "pending", 1)]);
  const next = upcoming.items[0];
  const today = todayKey();

  return (
    <>
      <PageHeader
        title="Today"
        description={formatDate(new Date())}
        actions={
          <Button asChild>
            <Link href="/rooms">Find a room</Link>
          </Button>
        }
      />
      {u.role === "club_rep" && !u.clubVerified ? (
        <p className="mb-6 flex items-center gap-2 rounded-control border border-pending/30 bg-pending/5 px-3 py-2 text-[13px] text-pending">
          <span className="size-1.5 rounded-full bg-pending" aria-hidden />
          Your club role is waiting for staff to confirm it. You can still book rooms.
        </p>
      ) : null}

      <div className="grid gap-10 lg:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-10">
          <section>
            <h2 className="mb-3 text-base font-medium">Your next booking</h2>
            {next ? (
              <Link href={`/bookings/${next.id}`} className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-hairline bg-surface p-5 transition-colors hover:border-hairline-strong">
                <div>
                  <div className="flex items-center gap-2">
                    <RoomPlate code={next.roomCode} size="lg" />
                    <span className="text-sm">{next.title}</span>
                  </div>
                  <p className="mt-2 font-mono text-[13px] text-fg-2">
                    {formatDate(next.startAt)} · {formatRange(next.startAt, next.endAt)}
                  </p>
                </div>
                <StatusPill status={next.status} />
              </Link>
            ) : (
              <EmptyState icon={CalendarDays} text="You have no approved bookings coming up" />
            )}
          </section>

          <section>
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-base font-medium">Waiting for staff</h2>
              <Link href="/bookings?status=pending" className="text-[13px] text-fg-2 underline-offset-4 hover:text-fg hover:underline">
                All pending
              </Link>
            </div>
            {pending.items.length ? (
              <ul className="divide-y divide-hairline rounded-card border border-hairline bg-surface">
                {pending.items.slice(0, 5).map((b) => (
                  <li key={b.id}>
                    <Link href={`/bookings/${b.id}`} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-raised/60">
                      <span className="flex items-center gap-2">
                        <RoomPlate code={b.roomCode} />
                        <span className="font-mono text-[13px] text-fg-2">
                          {formatDate(b.startAt)} · {formatRange(b.startAt, b.endAt, false)}
                        </span>
                      </span>
                      <StatusPill status={b.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-fg-2">No requests waiting.</p>
            )}
          </section>
        </div>

        <section>
          <h2 className="mb-3 text-base font-medium">Quick search</h2>
          <form method="get" action="/rooms" className="flex flex-col gap-4 rounded-card border border-hairline bg-surface p-5">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="q-type">Type</Label>
              <NativeSelect id="q-type" name="type" defaultValue="">
                <option value="">All rooms</option>
                <option value="classroom">Classroom</option>
                <option value="lab">Lab</option>
                <option value="seminar_room">Seminar room</option>
              </NativeSelect>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="q-date">Date</Label>
              <Input id="q-date" type="date" name="date" defaultValue={today} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="q-cap">People</Label>
              <Input id="q-cap" type="number" name="capacity" min={1} className="font-mono" />
            </div>
            <Button type="submit" variant="secondary">
              <Search aria-hidden />
              Search rooms
            </Button>
          </form>
        </section>
      </div>
    </>
  );
}
