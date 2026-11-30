import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui/misc";
import { RoomForm } from "@/components/admin/room-form";
import { requireStaff } from "@/server/auth/session";

export const metadata: Metadata = { title: "Add room" };

export default async function NewRoomPage() {
  await requireStaff({ path: "/admin/rooms/new" });
  return (
    <>
      <Link href="/admin/rooms" className="text-[13px] text-fg-2 underline-offset-4 hover:text-fg hover:underline">
        Rooms
      </Link>
      <PageHeader title="Add room" />
      <RoomForm />
    </>
  );
}
