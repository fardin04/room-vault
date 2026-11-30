import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/misc";
import { PolicyForm } from "@/components/admin/policy-form";
import { requireStaff } from "@/server/auth/session";
import { getPolicyForEdit } from "@/server/services/admin-system.service";

export const metadata: Metadata = { title: "Booking policy" };

const fin = (n: number) => (Number.isFinite(n) ? n : null);

export default async function SettingsPage() {
  const u = await requireStaff({ superOnly: true, path: "/admin/settings" });
  const { current, defaults } = await getPolicyForEdit(u);
  const pick = (p: typeof current) => ({
    leadShortH: p.leadTimes[0].minLeadMin / 60,
    leadMediumH: p.leadTimes[1].minLeadMin / 60,
    leadLongD: p.leadTimes[2].minLeadMin / 1440,
    horizonDays: p.horizonDays,
    quotaStudent: fin(p.quotas.student),
    quotaClubRep: fin(p.quotas.club_rep),
    quotaTeacher: fin(p.quotas.teacher),
    revokeCutoffMin: p.revokeCutoffMin,
  });
  return (
    <div className="max-w-3xl">
      <PageHeader title="Booking policy" description="Applies to new requests and checks immediately. Every change is written to the audit log." />
      <PolicyForm current={pick(current)} defaults={pick(defaults)} />
    </div>
  );
}
