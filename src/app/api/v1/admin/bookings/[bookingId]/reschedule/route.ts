import { handler, idParam, jsonBody, parseOr400 } from "@/server/http";
import * as ab from "@/server/services/admin-booking.service";
import * as bv from "@/lib/validation/booking";

export async function POST(req: Request, ctx: RouteContext<"/api/v1/admin/bookings/[bookingId]/reschedule">) {
  const { bookingId } = await ctx.params;
  return handler({ auth: true }, async ({ req: r, user, meta }) => {
    const id = idParam(bookingId);
    void r;
    const body = await jsonBody(r);
    const slot = parseOr400(bv.rescheduleSchema, body);
    const { reason } = parseOr400(bv.reasonSchema, body);
    await ab.rescheduleByAdmin(user, id, slot, reason, meta);
    return Response.json({ ok: true });
  })(req);
}
