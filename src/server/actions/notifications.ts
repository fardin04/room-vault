"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/server/auth/session";
import { markReadSchema } from "@/lib/validation/notification";
import { markRead } from "@/server/services/notification.service";

/** Mark one notification (id) or all as read. */
export async function markReadAction(fd: FormData) {
  const u = await getSession();
  if (!u) return;
  const id = fd.get("id");
  const p = markReadSchema.safeParse(id === "all" ? { all: true } : { ids: [id] });
  if (!p.success) return;
  await markRead(u, p.data);
  revalidatePath("/notifications");
  revalidatePath("/admin/notifications");
}
