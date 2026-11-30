import { AppShell } from "@/components/layout/app-shell";
import { staffNav } from "@/components/layout/nav";
import { UserMenu } from "@/components/layout/user-menu";
import { NotificationBell } from "@/components/layout/notification-bell";
import { CommandMenu } from "@/components/layout/command-menu";
import { LiveRefresh } from "@/components/realtime/live-refresh";
import { requireStaff } from "@/server/auth/session";
import { unreadCount } from "@/server/services/notification.service";

// Every /admin page returns the normal 404 to anyone who is not active staff with 2FA (SECURITY.md S5, S6).
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const u = await requireStaff();
  const unread = await unreadCount(u);
  return (
    <AppShell
      sections={staffNav(u.role === "super_admin")}
      home="/admin"
      topbarEnd={
        <>
          <CommandMenu bookingBase="/admin/requests" pages={staffNav(u.role === "super_admin").flatMap((s) => s.items.map(({ href, label }) => ({ href, label })))} />
          <NotificationBell count={unread} href="/admin/notifications" />
          <UserMenu name={u.name} email={u.email} roleLabel={u.role === "super_admin" ? "Super Admin" : "Admin"} />
        </>
      }
    >
      <LiveRefresh
        subs={[
          { channel: "private-staff", events: { "request.new": "New booking request", "request.decided": null } },
          { channel: `private-user-${u.id}`, events: { "notification.new": null } },
          ...(u.role === "super_admin" ? [{ channel: "private-staff-security", events: { "security.event": null } }] : []),
        ]}
      />
      {children}
    </AppShell>
  );
}
