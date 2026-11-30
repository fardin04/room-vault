import { handler, idParam, jsonBody, parseOr400 } from "@/server/http";
import * as ab from "@/server/services/admin-booking.service";
import * as v from "@/lib/validation/admin";

export async function POST(req: Request, ctx: RouteContext<"/api/v1/admin/bookings/[bookingId]/approve">) {
  const { bookingId } = await ctx.params;
  return handler({ auth: true }, async ({ req: r, user, meta }) => {
    const id = idParam(bookingId);
    void r;
    const b = parseOr400(v.decisionSchema, await jsonBody(r));
    const u = await ab.decide(user, id, b.version, "approved", b.note, meta);
    return Response.json({ ok: true, status: u.status, version: u.version });
  })(req);
}
