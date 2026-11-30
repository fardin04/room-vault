import { handler, idParam, jsonBody } from "@/server/http";
import * as ab from "@/server/services/admin-booking.service";

export async function POST(req: Request, ctx: RouteContext<"/api/v1/admin/series/[seriesId]/approve">) {
  const { seriesId } = await ctx.params;
  return handler({ auth: true }, async ({ req: r, user, meta }) => {
    const id = idParam(seriesId);
    void r;
    const body = (await jsonBody(r)) as { reason?: unknown };
    const n = await ab.decideSeries(user, id, "approved", typeof body?.reason === "string" ? body.reason : undefined, meta);
    return Response.json({ ok: true, count: n });
  })(req);
}
