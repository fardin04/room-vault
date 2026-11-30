"use server";

import { z } from "zod";
import { getSession } from "@/server/auth/session";
import { requestMeta } from "@/server/security/request";
import { adviseRequest, type Advice } from "@/server/services/ai-advisor.service";
import { toFormState } from "./form-state";

export type AdviceState = { advice?: Advice; error?: string };

/** Runs the slot advisor for one request. Only when an admin asks; nothing is sent to the requester. */
export async function adviseAction(bookingId: string): Promise<AdviceState> {
  const u = await getSession();
  const id = z.uuid().safeParse(bookingId);
  if (!u || !id.success) return { error: "Not available." };
  try {
    return { advice: await adviseRequest(u, id.data, await requestMeta()) };
  } catch (e) {
    return { error: toFormState(e).error ?? "Could not get advice. Try again." };
  }
}
