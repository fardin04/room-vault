import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Lock } from "lucide-react";
import { PageHeader, RoleBadge } from "@/components/ui/misc";
import { ClubVerifyButton } from "@/components/admin/request-tools";
import { UserRoleForm, UserSecurityTools } from "@/components/admin/user-tools";
import { formatDate } from "@/lib/format";
import { requireStaff } from "@/server/auth/session";
import { NotFoundError } from "@/server/errors";
import { requestMeta } from "@/server/security/request";
import { getUserDetail } from "@/server/services/user-admin.service";

export const metadata: Metadata = { title: "User" };

export default async function AdminUserDetailPage({ params }: PageProps<"/admin/users/[userId]">) {
  const { userId } = await params;
  const me = await requireStaff({ superOnly: true, path: "/admin/users" });
  let u: Awaited<ReturnType<typeof getUserDetail>>;
  try {
    u = await getUserDetail(me, userId, await requestMeta());
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    throw e;
  }
  const rows: [string, React.ReactNode][] = [
    ["Email", u.email],
    ["Role", <RoleBadge key="r" role={u.role} unverified={u.role === "club_rep" && !u.clubVerified} />],
    ["Department", u.department || "—"],
    ...(u.clubName ? ([["Club", u.clubName]] as [string, React.ReactNode][]) : []),
    ["University ID", <span key="i" className="font-mono">{u.universityId ?? "—"}</span>],
    ["Phone", <span key="p" className="font-mono">{u.phone ?? "—"}</span>],
    ["Two-step sign-in", u.twoFactorEnabled ? "On" : "Off"],
    ["Active sessions", <span key="s" className="font-mono">{u.activeSessions}</span>],
    ["Account lock", u.locked ? "Locked after failed sign-ins" : "Not locked"],
    ["Joined", formatDate(u.createdAt)],
  ];
  return (
    <div className="max-w-3xl">
      <Link href="/admin/users" className="text-[13px] text-fg-2 underline-offset-4 hover:text-fg hover:underline">
        Users
      </Link>
      <PageHeader title={u.name} description={u.status === "suspended" ? "Suspended" : undefined} />
      <dl className="divide-y divide-hairline rounded-card border border-hairline bg-surface">
        {rows.map(([k, v]) => (
          <div key={k} className="grid gap-1 px-5 py-3 sm:grid-cols-[180px_1fr]">
            <dt className="text-[13px] text-fg-2">{k}</dt>
            <dd className="text-sm">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 flex items-center gap-1.5 text-xs text-fg-3">
        <Lock className="size-3.5" aria-hidden />
        University ID and phone are decrypted for you; this view is written to the audit log
      </p>
      <section className="mt-10">
        <h2 className="mb-3 text-base font-medium">Role and status</h2>
        <UserRoleForm userId={u.id} role={u.role} status={u.status} self={u.id === me.id} />
      </section>
      {u.role === "club_rep" ? (
        <section className="mt-8">
          <h2 className="mb-3 text-base font-medium">Club role</h2>
          <ClubVerifyButton userId={u.id} verified={u.clubVerified} />
        </section>
      ) : null}
      <section className="mt-8">
        <h2 className="mb-3 text-base font-medium">Sign-in security</h2>
        <UserSecurityTools userId={u.id} locked={u.locked} twoFactor={u.twoFactorEnabled} />
      </section>
    </div>
  );
}
