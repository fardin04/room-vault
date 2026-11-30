import { z } from "zod";
import { handler } from "@/server/http";
import { NotFoundError } from "@/server/errors";
import { authorizeChannel } from "@/server/notify/realtime";

// Pusher private-channel authorisation (SECURITY.md S20): only your own user channel; staff channels for staff.
export const POST = handler({ auth: true }, async ({ req, user }) => {
  const form = new URLSearchParams(await req.text());
  const p = z
    .object({ socket_id: z.string().regex(/^\d+\.\d+$/), channel_name: z.string().regex(/^private-[a-z0-9-]{1,80}$/) })
    .safeParse({ socket_id: form.get("socket_id"), channel_name: form.get("channel_name") });
  if (!p.success) throw new NotFoundError();
  const auth = authorizeChannel(user, p.data.socket_id, p.data.channel_name);
  if (!auth) return Response.json({ error: { code: "NOT_FOUND", message: "Not found." } }, { status: 403 });
  return Response.json(auth);
});
