import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/misc";
import { RaceLab } from "@/components/admin/system-tools";
import { requireStaff } from "@/server/auth/session";

export const metadata: Metadata = { title: "Race Lab" };

export default async function RaceLabPage() {
  await requireStaff({ superOnly: true, path: "/admin/race-lab" });
  return (
    <div className="max-w-4xl">
      <PageHeader
        title="Race Lab"
        description="Sends 20 booking requests for the same slot at the same moment, each in its own transaction and without the friendly pre-check. Uses a hidden demo room; real rooms are never touched."
      />
      <RaceLab />
    </div>
  );
}
