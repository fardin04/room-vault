import { handler } from "@/server/http";
import { createOrRotateFeed, revokeFeed } from "@/server/services/calendar.service";

export const POST = handler({ auth: true }, async ({ user, meta }) => Response.json({ url: await createOrRotateFeed(user, meta) }, { status: 201 }));
export const DELETE = handler({ auth: true }, async ({ user, meta }) => {
  await revokeFeed(user, meta);
  return Response.json({ ok: true });
});
