import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarPlus, CheckCircle2, Download, MoveRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RoomPlate } from "@/components/ui/room-plate";
import { StatusPill, type BookingStatus } from "@/components/ui/status-pill";
import { formatDate, formatRange, formatTime } from "@/lib/format";
import { PURPOSE_LABEL } from "@/lib/validation/booking";
import { googleCalendarUrl } from "@/lib/calendar-link";
import { requireUser } from "@/server/auth/session";
import { NotFoundError } from "@/server/errors";
import { getDetail } from "@/server/services/booking.service";
import { CancelBookingDialog } from "./cancel-dialog";

export const metadata: Metadata = { title: "Booking" };

const STATUS_WORD: Record<string, string> = {
  pending: "Requested",
  approved: "Approved",
  rejected: "Rejected",
  cancelled: "Cancelled",
  revoked: "Revoked",
  expired: "Expired",
  completed: "Completed",
};

export default async function BookingDetailPage({ params, searchParams }: PageProps<"/bookings/[bookingId]">) {
  const { bookingId } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/bookings/${bookingId}`);
  let d: Awaited<ReturnType<typeof getDetail>>;
  try {
    if (!/^[0-9a-f-]{36}$/i.test(bookingId)) throw new NotFoundError();
    d = await getDetail(user, bookingId);
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    throw e;
  }
  const b = d.booking;
  const live = b.status === "pending" || b.status === "approved";
  const gcal = googleCalendarUrl({
    title: b.title,
    code: b.code,
    start: b.startAt,
    end: b.endAt,
    location: d.room.code + " " + d.room.name + ", " + d.room.building,
    link: (process.env.NEXT_PUBLIC_APP_URL ?? "") + "/bookings/" + b.id,
  });
  const calendarButtons = live ? (
    <>
      <Button asChild variant="secondary">
        <a href={gcal} target="_blank" rel="noopener noreferrer">
          <CalendarPlus aria-hidden />
          Add to Google Calendar
        </a>
      </Button>
      <Button asChild variant="secondary">
        <a href={"/api/v1/bookings/" + b.id + "/ics"} download>
          <Download aria-hidden />
          Download .ics
        </a>
      </Button>
    </>
  ) : null;

  return (
    <div className="max-w-3xl">
      <Link href="/bookings" className="text-[13px] text-fg-2 underline-offset-4 hover:text-fg hover:underline">
        My bookings
      </Link>

      {sp.created === "1" ? (
        <section className="mt-6 rounded-panel border border-hairline bg-surface p-6">
          <p className="flex items-center gap-2 text-sm text-approved">
            <CheckCircle2 className="size-4" aria-hidden />
            {sp.series ? `Weekly series sent: ${sp.series} weeks. Staff will approve or reject them` : "Request sent. Staff will approve or reject it"}
          </p>
          <p className="mt-4 font-mono text-[28px] leading-8 tracking-wide">{b.code}</p>
          <p className="mt-1 text-[13px] text-fg-2">Your booking code. Quote it if you contact the office</p>
          <div className="mt-5 flex flex-wrap gap-3">
            {calendarButtons}
            <Button asChild variant="ghost">
              <Link href="/bookings">View all bookings</Link>
            </Button>
          </div>
        </section>
      ) : null}
      {sp.moved === "1" ? (
        <p className="mt-6 flex items-center gap-2 rounded-control border border-pending/30 bg-pending/5 px-3 py-2 text-[13px] text-pending">
          <MoveRight className="size-4" aria-hidden />
          Moved to the new time. It is pending again until staff approve it
        </p>
      ) : null}

      <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-medium leading-8">{b.title}</h1>
          <p className="mt-2 font-mono text-[13px] text-fg-2">{b.code}</p>
        </div>
        <StatusPill status={b.status as BookingStatus} />
      </div>

      <dl className="mt-6 divide-y divide-hairline rounded-card border border-hairline bg-surface">
        {(
          [
            ["Room", <span key="r" className="flex items-center gap-2"><RoomPlate code={d.room.code} />{d.room.name}</span>],
            ["Date", formatDate(b.startAt)],
            ["Time", <span key="t" className="font-mono">{formatRange(b.startAt, b.endAt)}</span>],
            ["Purpose", PURPOSE_LABEL[b.purpose]],
            ["People", <span key="p" className="font-mono">{b.attendees}</span>],
            ...(b.description ? [["Details", b.description] as const] : []),
            ...(b.decisionNote ? [["Staff note", b.decisionNote] as const] : []),
            ...(b.cancelReason ? [["Cancel reason", b.cancelReason] as const] : []),
            ...(b.revokeReason ? [["Revoke reason", b.revokeReason] as const] : []),
          ] as [string, React.ReactNode][]
        ).map(([k, v]) => (
          <div key={k} className="grid gap-1 px-5 py-3 sm:grid-cols-[160px_1fr]">
            <dt className="text-[13px] text-fg-2">{k}</dt>
            <dd className="text-sm">{v}</dd>
          </div>
        ))}
      </dl>

      {d.canCancel || d.canReschedule || live ? (
        <div className="mt-6 flex flex-wrap gap-3">
          {sp.created !== "1" ? calendarButtons : null}
          {d.canReschedule ? (
            <Button asChild variant="secondary">
              <Link href={`/bookings/${b.id}/reschedule`}>Reschedule</Link>
            </Button>
          ) : null}
          {d.canCancel ? <CancelBookingDialog bookingId={b.id} code={b.code} /> : null}
        </div>
      ) : null}

      <section className="mt-10">
        <h2 className="text-base font-medium">History</h2>
        <ol className="mt-4 flex flex-col">
          {d.events.map((e, i) => (
            <li key={e.id} className="relative flex gap-4 pb-5 last:pb-0">
              {i < d.events.length - 1 ? <span className="absolute top-3 left-[5px] h-full w-px bg-hairline-strong" aria-hidden /> : null}
              <span className="mt-1.5 size-[11px] shrink-0 rounded-full border-2 border-fg-3 bg-bg" aria-hidden />
              <div>
                <p className="text-sm">
                  {STATUS_WORD[e.toStatus] ?? e.toStatus}
                  {e.note && e.note.startsWith("Rescheduled") ? " · moved to a new time" : ""} <span className="text-fg-2">by {e.actor}</span>
                </p>
                <p className="font-mono text-xs text-fg-3">
                  {formatDate(e.createdAt)}, {formatTime(e.createdAt)}
                </p>
                {e.note && !e.note.startsWith("Rescheduled") ? <p className="mt-1 text-[13px] text-fg-2">{e.note}</p> : null}
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
