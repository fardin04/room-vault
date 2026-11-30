import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui/misc";
import { isoDateKey } from "@/lib/validation/booking";
import { requireStaff } from "@/server/auth/session";
import { listAllRooms } from "@/server/services/admin-system.service";
import { todayKey } from "@/server/services/room.service";
import { DirectBookingForm } from "./direct-booking-form";

export const metadata: Metadata = { title: "Direct booking" };

export default async function DirectBookingPage({ searchParams }: PageProps<"/admin/bookings/new">) {
  const u = await requireStaff({ path: "/admin/bookings/new" });
  const sp = await searchParams;
  const rooms = (await listAllRooms(u)).filter((r) => r.isActive && !r.isDemo);
  return (
    <div className="max-w-2xl">
      <Link href="/admin/bookings" className="text-[13px] text-fg-2 underline-offset-4 hover:text-fg hover:underline">
        Calendar
      </Link>
      <PageHeader title="Direct booking" description="For official events. Approved at once and still checked for clashes by the database." />
      <DirectBookingForm rooms={rooms.map((r) => ({ id: r.id, code: r.code, name: r.name, capacity: r.capacity }))} dateKey={isoDateKey.safeParse(sp.date).data ?? todayKey()} />
    </div>
  );
}
