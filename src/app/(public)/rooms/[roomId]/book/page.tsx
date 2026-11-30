import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RoomPlate } from "@/components/ui/room-plate";
import { LiveRefresh } from "@/components/realtime/live-refresh";
import { toTimelineBlocks } from "@/components/booking/blocks";
import { isoDateKey } from "@/lib/validation/booking";
import { requireUser } from "@/server/auth/session";
import { NotFoundError } from "@/server/errors";
import { getBookingFormData } from "@/server/services/booking-page.service";
import { todayKey } from "@/server/services/room.service";
import { BookingForm } from "./booking-form";

export const metadata: Metadata = { title: "Request a room" };

const minuteParam = (v: unknown) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 && n <= 24 * 60 && n % 15 === 0 ? n : undefined;
};

export default async function BookRoomPage({ params, searchParams }: PageProps<"/rooms/[roomId]/book">) {
  const { roomId } = await params;
  const sp = await searchParams;
  const dateKey = isoDateKey.safeParse(sp.date).data ?? todayKey();
  const user = await requireUser(`/rooms/${roomId}/book?date=${dateKey}`);
  let data: Awaited<ReturnType<typeof getBookingFormData>>;
  try {
    if (!/^[0-9a-f-]{36}$/i.test(roomId)) throw new NotFoundError();
    data = await getBookingFormData(user, roomId, dateKey);
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    throw e;
  }
  const start = minuteParam(sp.start);
  const end = minuteParam(sp.end);
  const dayStart = new Date(`${dateKey}T00:00:00+06:00`).toISOString();

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-10 lg:px-8">
      <LiveRefresh subs={[{ channel: `room-${data.room.id}`, events: { "availability.changed": "This room's timeline just changed" } }]} />
      <Link href={`/rooms/${data.room.id}?date=${dateKey}`} className="text-[13px] text-fg-2 underline-offset-4 hover:text-fg hover:underline">
        Back to room
      </Link>
      <div className="mt-4 flex items-center gap-3">
        <h1 className="text-[28px] font-medium leading-8">Request</h1>
        <RoomPlate code={data.room.code} size="lg" />
        <span className="text-sm text-fg-2">
          {data.room.name} · <span className="font-mono">{data.room.capacity}</span> seats
        </span>
      </div>
      <p className="mt-2 text-sm text-fg-2">Staff review every request. Pending requests already hold the time, so nobody else can take it meanwhile.</p>
      <div className="mt-8">
        <BookingForm
          key={dateKey}
          room={data.room}
          dateKey={dateKey}
          blocks={toTimelineBlocks(data.blocks, dayStart)}
          policy={data.policy}
          actor={{ role: user.role, status: user.status }}
          activeCount={data.activeCount}
          initial={start !== undefined && end !== undefined && end > start ? { start, end } : undefined}
        />
      </div>
    </div>
  );
}
