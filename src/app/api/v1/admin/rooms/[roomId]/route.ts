import { handler, idParam, jsonBody, parseOr400 } from "@/server/http";
import * as sys from "@/server/services/admin-system.service";
import * as v from "@/lib/validation/admin";

export async function PATCH(req: Request, ctx: RouteContext<"/api/v1/admin/rooms/[roomId]">) {
  const { roomId } = await ctx.params;
  return handler({ auth: true }, async ({ req: r, user, meta }) => {
    const id = idParam(roomId);
    void r;
    return Response.json({ room: await sys.saveRoom(user, id, parseOr400(v.roomSchema, await jsonBody(r)), meta) });
  })(req);
}
