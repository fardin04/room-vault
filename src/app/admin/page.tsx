import type { Metadata } from "next";
import { ClipboardList } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { formatDate } from "@/lib/format";
import { requireStaff } from "@/server/auth/session";

export const metadata: Metadata = { title: "Requests today" };

// shortcut: placeholder until Phase 4 adds the stat tiles, today's grid and the urgent list.
export default async function AdminOverviewPage() {
  await requireStaff({ path: "/admin" });
  return (
    <>
      <PageHeader title="Requests today" description={formatDate(new Date())} />
      <EmptyState icon={ClipboardList} text="The request queue arrives with the booking engine" />
    </>
  );
}
