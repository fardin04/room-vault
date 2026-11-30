import "server-only";
import { and, count, desc, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/server/db/client";
import { notifications, user } from "@/server/db/schema";

export const notificationRepo = {
  async insertMany(rows: (typeof notifications.$inferInsert)[]) {
    if (rows.length) await db.insert(notifications).values(rows);
  },
  async list(userId: string, unreadOnly: boolean, limit = 50) {
    const where = unreadOnly ? and(eq(notifications.userId, userId), isNull(notifications.readAt)) : eq(notifications.userId, userId);
    return db.select().from(notifications).where(where).orderBy(desc(notifications.createdAt)).limit(limit);
  },
  async unreadCount(userId: string) {
    const [r] = await db.select({ n: count() }).from(notifications).where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
    return r?.n ?? 0;
  },
  /** Scoped: only the owner's notifications are touched. */
  async markRead(userId: string, ids: string[] | "all") {
    const scope = and(eq(notifications.userId, userId), isNull(notifications.readAt));
    await db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(ids === "all" ? scope : and(scope, inArray(notifications.id, ids)));
  },
  async staffRecipients() {
    return db
      .select({ id: user.id, email: user.email })
      .from(user)
      .where(and(inArray(user.role, ["admin", "super_admin"]), eq(user.status, "active")));
  },
};
