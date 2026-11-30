import { handler, idParam, jsonBody, parseOr400 } from "@/server/http";
import * as ab from "@/server/services/admin-booking.service";
import * as v from "@/lib/validation/admin";

export async function POST(req: Request, ctx: RouteContext<"/api/v1/admin/bookings/[bookingId]/revoke">) {
  const { bookingId } = await ctx.params;
  return handler({ auth: true }, async ({ req: r, user, meta }) => {
    const id = idParam(bookingId);
    void r;
    const b = parseOr400(v.revokeSchema, await jsonBody(r));
    return Response.json({ ok: true, ...(await ab.revoke(user, id, b.reason, b.emergencyConfirmCode, meta)) });
  })(req);
}
