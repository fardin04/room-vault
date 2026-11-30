import { z } from "zod";
import { handler } from "@/server/http";
import * as av from "@/server/services/admin-view.service";
import * as bv from "@/lib/validation/booking";

export const GET = handler({ auth: true }, async ({ req, user }) => {
  const q = new URL(req.url).searchParams;
  const status = z.enum(["pending", "approved", "decided", "all"]).catch("pending").parse(q.get("status") ?? undefined);
  const rows = await av.listRequests(user, {
    status,
    type: q.get("type") ?? undefined,
    roomId: z.uuid().optional().catch(undefined).parse(q.get("roomId") ?? undefined),
    date: bv.isoDateKey.optional().catch(undefined).parse(q.get("date") ?? undefined),
    role: q.get("role") ?? undefined,
  });
  return Response.json({ items: rows.map((row) => ({ booking: row.booking, room: row.roomCode, requester: { name: row.requesterName, role: row.requesterRole } })) });
});
