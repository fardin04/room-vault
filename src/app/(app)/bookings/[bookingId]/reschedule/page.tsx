import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RoomPlate } from "@/components/ui/room-plate";
import { toTimelineBlocks } from "@/components/booking/blocks";
import { formatDate, formatRange } from "@/lib/format";
import { isoDateKey } from "@/lib/validation/booking";
import { requireUser } from "@/server/auth/session";
import { NotFoundError } from "@/server/errors";
import { getRescheduleData } from "@/server/services/booking-page.service";
import { RescheduleForm } from "./reschedule-form";

export const metadata: Metadata = { title: "Reschedule" };

const minuteParam = (v: unknown) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 && n <= 24 * 60 && n % 15 === 0 ? n : undefined;
};

export default async function ReschedulePage({ params, searchParams }: PageProps<"/bookings/[bookingId]/reschedule">) {
  const { bookingId } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/bookings/${bookingId}/reschedule`);
  let d: Awaited<ReturnType<typeof getRescheduleData>>;
  try {
    if (!/^[0-9a-f-]{36}$/i.test(bookingId)) throw new NotFoundError();
    d = await getRescheduleData(user, bookingId, isoDateKey.safeParse(sp.date).data);
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    throw e;
  }
  const start = minuteParam(sp.start) ?? d.ghost?.start;
  const end = minuteParam(sp.end) ?? d.ghost?.end;
  const dayStart = new Date(`${d.dateKey}T00:00:00+06:00`).toISOString();

  return (
    <div className="max-w-[1100px]">
      <Link href={`/bookings/${d.booking.id}`} className="text-[13px] text-fg-2 underline-offset-4 hover:text-fg hover:underline">
        Back to booking
      </Link>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <h1 className="text-[28px] font-medium leading-8">Reschedule</h1>
        <RoomPlate code={d.room.code} size="lg" />
        <span className="font-mono text-[13px] text-fg-2">{d.booking.code}</span>
      </div>
      <p className="mt-2 text-sm text-fg-2">
        Now: {formatDate(d.booking.startAt)}, <span className="font-mono">{formatRange(d.booking.startAt, d.booking.endAt)}</span>. The move happens in one step: if the new time is taken, your booking stays as it is.
        {d.booking.status === "approved" ? " An approved booking goes back to pending after a move." : ""}
      </p>
      <div className="mt-8">
        <RescheduleForm
          key={d.dateKey}
          bookingId={d.booking.id}
          room={d.room}
          dateKey={d.dateKey}
          blocks={toTimelineBlocks(d.blocks, dayStart)}
          ghost={d.ghost}
          policy={d.policy}
          actor={{ role: user.role, status: user.status }}
          activeCount={d.activeCount}
          attendees={d.booking.attendees}
          original={{ start: d.booking.startAt, end: d.booking.endAt }}
          initial={start !== undefined && end !== undefined && end > start ? { start, end } : undefined}
        />
      </div>
    </div>
  );
}
