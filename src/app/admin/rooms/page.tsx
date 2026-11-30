import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader, RoomTypeLabel } from "@/components/ui/misc";
import { RoomPlate } from "@/components/ui/room-plate";
import { FormMessage } from "@/components/auth/form-bits";
import { requireStaff } from "@/server/auth/session";
import { listAllRooms } from "@/server/services/admin-system.service";

export const metadata: Metadata = { title: "Rooms" };

export default async function AdminRoomsPage({ searchParams }: PageProps<"/admin/rooms">) {
  const u = await requireStaff({ path: "/admin/rooms" });
  const rooms = (await listAllRooms(u)).filter((r) => !r.isDemo);
  const saved = (await searchParams).saved === "1";
  return (
    <>
      <PageHeader
        title="Rooms"
        description={`${rooms.filter((r) => r.isActive).length} bookable · ${rooms.filter((r) => !r.isActive).length} deactivated`}
        actions={
          <Button asChild>
            <Link href="/admin/rooms/new">
              <Plus aria-hidden />
              Add room
            </Link>
          </Button>
        }
      />
      {saved ? (
        <div className="mb-4">
          <FormMessage message="Room saved." />
        </div>
      ) : null}
      <div className="overflow-x-auto rounded-card border border-hairline bg-surface">
        <table className="w-full text-left text-[13px]">
          <thead className="bg-raised text-fg-2">
            <tr>
              <th className="px-4 py-2.5 font-medium">Room</th>
              <th className="px-4 py-2.5 font-medium">Type</th>
              <th className="px-4 py-2.5 text-right font-medium">Seats</th>
              <th className="px-4 py-2.5 font-medium">Hours</th>
              <th className="px-4 py-2.5 font-medium">Status</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {rooms.map((r) => (
              <tr key={r.id} className={r.isActive ? undefined : "text-fg-3"}>
                <td className="px-4 py-3">
                  <span className="flex items-center gap-3">
                    <RoomPlate code={r.code} />
                    {r.name}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <RoomTypeLabel type={r.type} />
                </td>
                <td className="px-4 py-3 text-right font-mono">{r.capacity}</td>
                <td className="px-4 py-3 font-mono">
                  {r.openTime.slice(0, 5)}–{r.closeTime.slice(0, 5)}
                </td>
                <td className="px-4 py-3">{r.isActive ? "Bookable" : "Deactivated"}</td>
                <td className="px-4 py-3 text-right">
                  <Link href={`/admin/rooms/${r.id}/edit`} className="text-accent underline-offset-4 hover:underline">
                    Edit
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
