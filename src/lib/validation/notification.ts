import { z } from "zod";

export const notificationListSchema = z.object({ unread: z.enum(["0", "1"]).optional() });

/** Body of POST /api/v1/notifications/read: a bounded list of ids, or everything. */
export const markReadSchema = z.union([z.strictObject({ ids: z.array(z.uuid()).min(1).max(100) }), z.strictObject({ all: z.literal(true) })]);
export type MarkRead = z.infer<typeof markReadSchema>;
