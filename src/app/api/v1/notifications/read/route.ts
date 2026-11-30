import { handler, jsonBody, parseOr400 } from "@/server/http";
import { markReadSchema } from "@/lib/validation/notification";
import { markRead } from "@/server/services/notification.service";

export const POST = handler({ auth: true }, async ({ req, user }) => {
  await markRead(user, parseOr400(markReadSchema, await jsonBody(req)));
  return Response.json({ ok: true });
});
