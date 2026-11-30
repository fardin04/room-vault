import { PublicFooter, PublicHeader } from "@/components/layout/public-header";
import { getSession } from "@/server/auth/session";
import { isStaffRole } from "@/lib/rbac/permissions";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const u = await getSession();
  return (
    <div className="flex min-h-dvh flex-col">
      <PublicHeader home={u ? (isStaffRole(u.role) ? "/admin" : "/dashboard") : undefined} />
      <main className="flex-1">{children}</main>
      <PublicFooter />
    </div>
  );
}
