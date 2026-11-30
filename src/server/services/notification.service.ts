import "server-only";
import type { SessionUser } from "@/server/auth/session";
import { assertCan } from "@/server/auth/authorize";
import { notificationRepo } from "@/server/db/repos/notification.repo";
import type { MarkRead } from "@/lib/validation/notification";

export function listNotifications(u: SessionUser, unreadOnly = false) {
  assertCan(u, "notification.read");
  return notificationRepo.list(u.id, unreadOnly);
}

export const unreadCount = (u: SessionUser) => notificationRepo.unreadCount(u.id).catch(() => 0);

/** Scoped to the caller in the repository, so foreign ids are silently ignored. */
export async function markRead(u: SessionUser, input: MarkRead) {
  assertCan(u, "notification.read");
  await notificationRepo.markRead(u.id, "all" in input ? "all" : input.ids);
}
