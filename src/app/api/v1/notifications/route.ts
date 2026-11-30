import { handler } from "@/server/http";
import { notificationListSchema } from "@/lib/validation/notification";
import { listNotifications } from "@/server/services/notification.service";

export const GET = handler({ auth: true }, async ({ req, user }) => {
  const q = notificationListSchema.parse(Object.fromEntries(new URL(req.url).searchParams));
  return Response.json({ notifications: await listNotifications(user, q.unread === "1") });
});
