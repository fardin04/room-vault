import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/misc";
import { RoomForm } from "@/components/admin/room-form";
import { requireStaff } from "@/server/auth/session";
import { NotFoundError } from "@/server/errors";
import { getRoomForEdit } from "@/server/services/admin-system.service";

export const metadata: Metadata = { title: "Edit room" };

export default async function EditRoomPage({ params }: PageProps<"/admin/rooms/[roomId]/edit">) {
  const { roomId } = await params;
  const u = await requireStaff({ path: "/admin/rooms" });
  let room: Awaited<ReturnType<typeof getRoomForEdit>>;
  try {
    if (!/^[0-9a-f-]{36}$/i.test(roomId)) throw new NotFoundError();
    room = await getRoomForEdit(u, roomId);
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    throw e;
  }
  return (
    <>
      <Link href="/admin/rooms" className="text-[13px] text-fg-2 underline-offset-4 hover:text-fg hover:underline">
        Rooms
      </Link>
      <PageHeader title={`Edit ${room.code}`} />
      <RoomForm room={room} />
    </>
  );
}
