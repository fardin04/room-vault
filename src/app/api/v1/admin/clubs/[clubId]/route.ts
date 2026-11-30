import { handler, idParam, jsonBody, parseOr400 } from "@/server/http";
import * as sys from "@/server/services/admin-system.service";
import * as v from "@/lib/validation/admin";

export async function PATCH(req: Request, ctx: RouteContext<"/api/v1/admin/clubs/[clubId]">) {
  const { clubId } = await ctx.params;
  return handler({ auth: true }, async ({ req: r, user, meta }) => {
    const id = idParam(clubId);
    void r;
    await sys.saveClub(user, id, parseOr400(v.clubSchema, await jsonBody(r)), meta);
    return Response.json({ ok: true });
  })(req);
}
