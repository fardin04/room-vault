import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/misc";
import { NotificationList } from "@/components/notifications/notification-list";
import { requireStaff } from "@/server/auth/session";
import { listNotifications } from "@/server/services/notification.service";

export const metadata: Metadata = { title: "Notifications" };

export default async function StaffNotificationsPage() {
  const u = await requireStaff({ path: "/admin/notifications" });
  return (
    <div className="max-w-3xl">
      <PageHeader title="Notifications" />
      <NotificationList items={await listNotifications(u)} />
    </div>
  );
}
