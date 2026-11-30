import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/misc";
import { ClubForm } from "@/components/admin/club-form";
import { requireStaff } from "@/server/auth/session";
import { listClubs } from "@/server/services/admin-system.service";

export const metadata: Metadata = { title: "Clubs" };

export default async function AdminClubsPage() {
  const u = await requireStaff({ superOnly: true, path: "/admin/clubs" });
  const clubs = await listClubs(u);
  return (
    <div className="max-w-3xl">
      <PageHeader title="Clubs" description="Club representatives choose from this list when they register." />
      <ul className="divide-y divide-hairline rounded-card border border-hairline bg-surface">
        {clubs.map((c) => (
          <li key={c.id} className="px-5 py-4">
            <ClubForm club={c} />
          </li>
        ))}
      </ul>
      <section className="mt-8">
        <h2 className="mb-3 text-base font-medium">Add a club</h2>
        <ClubForm />
      </section>
    </div>
  );
}
