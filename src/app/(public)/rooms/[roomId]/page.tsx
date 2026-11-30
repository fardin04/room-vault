import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarPlus, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RoomTypeLabel } from "@/components/ui/misc";
import { RoomPlate } from "@/components/ui/room-plate";
import { StatusPill } from "@/components/ui/status-pill";
import { DayTimeline } from "@/components/booking/day-timeline";
import { LiveRefresh } from "@/components/realtime/live-refresh";
import { hhmmToMinutes, toTimelineBlocks } from "@/components/booking/blocks";
import { formatDate, formatRange, minuteOfDay } from "@/lib/format";
import { FEATURE_LABEL, isoDateKey } from "@/lib/validation/booking";
import { NotFoundError } from "@/server/errors";
import { getRoomDay, todayKey } from "@/server/services/room.service";

export const metadata: Metadata = { title: "Room" };

const shift = (key: string, d: number) => new Date(Date.parse(`${key}T12:00:00+06:00`) + d * 86400000).toISOString().slice(0, 10);

export default async function RoomPage({ params, searchParams }: PageProps<"/rooms/[roomId]">) {
  const { roomId } = await params;
  const sp = await searchParams;
  const dateKey = isoDateKey.safeParse(sp.date).data ?? todayKey();
  let day: Awaited<ReturnType<typeof getRoomDay>>;
  try {
    if (!/^[0-9a-f-]{36}$/i.test(roomId)) throw new NotFoundError();
    day = await getRoomDay(roomId, dateKey);
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    throw e;
  }
  const { room, blocks } = day;
  const dayStart = new Date(`${dateKey}T00:00:00+06:00`).toISOString();
  const isToday = dateKey === todayKey();

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-10 lg:px-8">
      <LiveRefresh subs={[{ channel: `room-${room.id}`, events: { "availability.changed": null } }]} />
      <Link href={`/rooms?date=${dateKey}`} className="text-[13px] text-fg-2 underline-offset-4 hover:text-fg hover:underline">
        All rooms
      </Link>
      <div className="mt-4 flex flex-wrap items-start justify-between gap-6">
        <div>
          <div className="flex items-center gap-3">
            <RoomPlate code={room.code} size="lg" />
            <h1 className="text-[28px] font-medium leading-8">{room.name}</h1>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-fg-2">
            <RoomTypeLabel type={room.type} />
            <span>
              <span className="font-mono">{room.capacity}</span> seats
            </span>
            <span>
              {room.building}
              {room.floor !== null ? `, floor ${room.floor}` : ""}
            </span>
            <span className="font-mono">
              Open {room.openTime.slice(0, 5)}–{room.closeTime.slice(0, 5)}
            </span>
          </div>
          {room.features.length ? (
            <p className="mt-2 text-[13px] text-fg-3">{room.features.map((f) => FEATURE_LABEL[f as keyof typeof FEATURE_LABEL] ?? f).join(" · ")}</p>
          ) : null}
        </div>
        <Button asChild size="lg">
          <Link href={`/rooms/${room.id}/book?date=${dateKey}`}>
            <CalendarPlus aria-hidden />
            Request this room
          </Link>
        </Button>
      </div>

      <section className="mt-10">
        <div className="mb-4 flex items-center gap-2">
          <Button asChild variant="ghost" size="icon" aria-label="Previous day">
            <Link href={`/rooms/${room.id}?date=${shift(dateKey, -1)}`}>
              <ChevronLeft />
            </Link>
          </Button>
          <h2 className="min-w-44 text-center text-base font-medium">{formatDate(`${dateKey}T12:00:00+06:00`)}</h2>
          <Button asChild variant="ghost" size="icon" aria-label="Next day">
            <Link href={`/rooms/${room.id}?date=${shift(dateKey, 1)}`}>
              <ChevronRight />
            </Link>
          </Button>
          {!isToday ? (
            <Link href={`/rooms/${room.id}`} className="ml-2 text-[13px] text-fg-2 underline-offset-4 hover:underline">
              Today
            </Link>
          ) : null}
        </div>
        <div className="rounded-panel border border-hairline bg-bg-deep p-4">
          <DayTimeline
            rows={[{ id: room.id, code: room.code, blocks: toTimelineBlocks(blocks, dayStart) }]}
            open={hhmmToMinutes(room.openTime)}
            close={hhmmToMinutes(room.closeTime)}
            labelStep={1}
            now={isToday ? minuteOfDay(new Date()) : undefined}
          />
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-base font-medium">Booked times</h2>
        {blocks.length ? (
          <ul className="mt-3 divide-y divide-hairline rounded-card border border-hairline bg-surface">
            {blocks.map((b) => (
              <li key={b.start} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <span className="font-mono text-sm">{formatRange(b.start, b.end)}</span>
                <span className="flex items-center gap-3 text-[13px] text-fg-2">
                  {b.label}
                  <StatusPill status={b.status} />
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-fg-2">Nothing is booked on this day yet.</p>
        )}
      </section>
    </div>
  );
}
