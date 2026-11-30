import { z } from "zod";
import { handler, idParam, jsonBody, parseOr400 } from "@/server/http";
import * as sys from "@/server/services/admin-system.service";

export async function PATCH(req: Request, ctx: RouteContext<"/api/v1/admin/users/[userId]/club-verification">) {
  const { userId } = await ctx.params;
  return handler({ auth: true }, async ({ req: r, user, meta }) => {
    const id = idParam(userId);
    void r;
    const { verified } = parseOr400(z.object({ verified: z.boolean() }), await jsonBody(r));
    await sys.setClubVerified(user, id, verified, meta);
    return Response.json({ ok: true });
  })(req);
}
