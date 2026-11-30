import { AppShell } from "@/components/layout/app-shell";
import { USER_NAV } from "@/components/layout/nav";
import { UserMenu } from "@/components/layout/user-menu";
import { NotificationBell } from "@/components/layout/notification-bell";
import { CommandMenu } from "@/components/layout/command-menu";
import { LiveRefresh } from "@/components/realtime/live-refresh";
import { requireUser } from "@/server/auth/session";
import { unreadCount } from "@/server/services/notification.service";

const ROLE_LABEL = { student: "Student", club_rep: "Club Rep", teacher: "Teacher", admin: "Admin", super_admin: "Super Admin" } as const;

export default async function SignedInLayout({ children }: { children: React.ReactNode }) {
  const u = await requireUser();
  const unread = await unreadCount(u);
  return (
    <AppShell
      sections={USER_NAV}
      home="/dashboard"
      topbarEnd={
        <>
          <CommandMenu bookingBase="/bookings" pages={USER_NAV.flatMap((s) => s.items.map(({ href, label }) => ({ href, label })))} />
          <NotificationBell count={unread} href="/notifications" />
          <UserMenu name={u.name} email={u.email} roleLabel={ROLE_LABEL[u.role]} settingsHref="/settings/profile" />
        </>
      }
    >
      <LiveRefresh
        subs={[{ channel: `private-user-${u.id}`, events: { "notification.new": "You have a new notification", "booking.updated": null } }]}
      />
      {children}
    </AppShell>
  );
}
