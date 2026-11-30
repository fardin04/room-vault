import { AppShell } from "@/components/layout/app-shell";
import { staffNav } from "@/components/layout/nav";
import { UserMenu } from "@/components/layout/user-menu";
import { requireStaff } from "@/server/auth/session";

// Every /admin page returns the normal 404 to anyone who is not active staff with 2FA (SECURITY.md S5, S6).
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const u = await requireStaff();
  return (
    <AppShell
      sections={staffNav(u.role === "super_admin")}
      home="/admin"
      topbarEnd={<UserMenu name={u.name} email={u.email} roleLabel={u.role === "super_admin" ? "Super Admin" : "Admin"} />}
    >
      {children}
    </AppShell>
  );
}
