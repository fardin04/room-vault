import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { RoomPlate } from "@/components/ui/room-plate";
import { StatusPill } from "@/components/ui/status-pill";
import { formatDate, formatRange } from "@/lib/format";
import { cn } from "@/lib/utils";
import { myBookingsSchema, type BookingTab } from "@/lib/validation/booking";
import { requireUser } from "@/server/auth/session";
import { listMine } from "@/server/services/booking.service";

export const metadata: Metadata = { title: "My bookings" };

const TABS: { id: BookingTab; label: string; empty: string }[] = [
  { id: "upcoming", label: "Upcoming", empty: "No approved bookings coming up" },
  { id: "pending", label: "Pending", empty: "No requests waiting for staff" },
  { id: "past", label: "Past", empty: "No past bookings yet" },
  { id: "closed", label: "Cancelled and rejected", empty: "Nothing cancelled, rejected or expired" },
];

export default async function MyBookingsPage({ searchParams }: PageProps<"/bookings">) {
  const sp = await searchParams;
  const q = myBookingsSchema.parse({ status: sp.status, page: sp.page });
  const user = await requireUser(`/bookings?status=${q.status}`);
  const { items, hasMore } = await listMine(user, q.status, q.page);
  const tab = TABS.find((t) => t.id === q.status)!;

  return (
    <>
      <PageHeader
        title="My bookings"
        actions={
          <Button asChild>
            <Link href="/rooms">Find a room</Link>
          </Button>
        }
      />
      <nav aria-label="Booking status" className="flex gap-6 overflow-x-auto border-b border-hairline">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={`/bookings?status=${t.id}`}
            aria-current={t.id === q.status ? "page" : undefined}
            className={cn("-mb-px whitespace-nowrap border-b-2 pb-3 text-sm transition-colors", t.id === q.status ? "border-accent font-medium text-fg" : "border-transparent text-fg-2 hover:text-fg")}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      <div className="mt-6">
        {!items.length ? (
          <EmptyState icon={CalendarDays} text={tab.empty} action={<Link href="/rooms" className="text-sm text-accent hover:underline">Find a room</Link>} />
        ) : (
          <ul className="divide-y divide-hairline rounded-card border border-hairline bg-surface">
            {items.map((b) => (
              <li key={b.id}>
                <Link href={`/bookings/${b.id}`} className="grid gap-2 px-4 py-3 transition-colors hover:bg-raised/60 md:grid-cols-[120px_1fr_auto] md:items-center md:gap-4">
                  <span className="font-mono text-[13px] text-fg-2">{b.code}</span>
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-2">
                      <RoomPlate code={b.roomCode} />
                      <span className="truncate text-sm">{b.title}</span>
                    </span>
                    <span className="mt-1 block font-mono text-xs text-fg-2">
                      {formatDate(b.startAt)} · {formatRange(b.startAt, b.endAt)}
                    </span>
                  </span>
                  <StatusPill status={b.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {q.page > 1 || hasMore ? (
          <div className="mt-4 flex gap-3">
            {q.page > 1 ? (
              <Button asChild variant="secondary" size="sm">
                <Link href={`/bookings?status=${q.status}&page=${q.page - 1}`}>Newer</Link>
              </Button>
            ) : null}
            {hasMore ? (
              <Button asChild variant="secondary" size="sm">
                <Link href={`/bookings?status=${q.status}&page=${q.page + 1}`}>Older</Link>
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </>
  );
}
