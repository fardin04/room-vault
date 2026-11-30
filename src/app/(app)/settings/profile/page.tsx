import type { Metadata } from "next";
import { Lock } from "lucide-react";
import { RoleBadge } from "@/components/ui/misc";
import { formatDate } from "@/lib/format";
import { requireUser } from "@/server/auth/session";
import { getOwnProfile } from "@/server/services/account.service";

export const metadata: Metadata = { title: "Profile" };

const positionLabel = (p: string) => p.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

export default async function ProfilePage() {
  const u = await requireUser("/settings/profile");
  const p = await getOwnProfile(u);
  const rows: [string, React.ReactNode][] = [
    ["Name", p.name],
    ["Email", p.email],
    ["Role", <RoleBadge key="r" role={p.role} unverified={p.role === "club_rep" && !p.clubVerified} />],
    ["Department", p.department || "—"],
    ...(p.designation ? ([["Designation", p.designation]] as [string, React.ReactNode][]) : []),
    ...(p.clubName
      ? ([[p.isClubModerator ? "Club moderator" : "Club", `${p.clubName}${p.clubPosition ? ` · ${positionLabel(p.clubPosition)}` : ""}`]] as [string, React.ReactNode][])
      : []),
    ["University ID", <span key="u" className="font-mono">{p.universityId ?? "—"}</span>],
    ["Phone", p.phone ? <span key="p" className="font-mono">{p.phone}</span> : "—"],
    ["Member since", formatDate(p.createdAt)],
  ];
  return (
    <section>
      <dl className="divide-y divide-hairline rounded-card border border-hairline bg-surface">
        {rows.map(([k, v]) => (
          <div key={k} className="grid grid-cols-1 gap-1 px-5 py-3 sm:grid-cols-[180px_1fr]">
            <dt className="text-[13px] text-fg-2">{k}</dt>
            <dd className="text-sm">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 flex items-center gap-2 text-[13px] text-fg-3">
        <Lock className="size-4" strokeWidth={1.5} aria-hidden />
        University ID and phone are stored encrypted and shown only to you and to staff when needed
      </p>
    </section>
  );
}
