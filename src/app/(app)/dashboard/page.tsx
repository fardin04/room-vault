import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, DoorOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { formatDate } from "@/lib/format";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Today" };

// shortcut: placeholder until Phase 3 adds next booking, pending requests and quick search.
export default async function DashboardPage() {
  const u = await requireUser();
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
      <section>
        <h2 className="mb-3 text-base font-medium">Your next booking</h2>
        <EmptyState
          icon={CalendarDays}
          text="You have no upcoming bookings"
          action={
            <Button asChild variant="secondary" size="sm">
              <Link href="/rooms">
                <DoorOpen aria-hidden />
                Browse rooms
              </Link>
            </Button>
          }
        />
      </section>
    </>
  );
}
