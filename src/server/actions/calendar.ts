"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/server/auth/session";
import { requestMeta } from "@/server/security/request";
import { createOrRotateFeed, revokeFeed } from "@/server/services/calendar.service";

export type FeedState = { url?: string; message?: string; error?: string };

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- useActionState passes the previous state
export async function rotateFeedAction(_prev: FeedState): Promise<FeedState> {
  const u = await getSession();
  if (!u) return { error: "Sign in again." };
  const url = await createOrRotateFeed(u, await requestMeta());
  revalidatePath("/settings/calendar");
  return { url };
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- useActionState passes the previous state
export async function revokeFeedAction(_prev: FeedState): Promise<FeedState> {
  const u = await getSession();
  if (!u) return { error: "Sign in again." };
  await revokeFeed(u, await requestMeta());
  revalidatePath("/settings/calendar");
  return { message: "Feed turned off. Calendars that subscribed will stop updating." };
}
