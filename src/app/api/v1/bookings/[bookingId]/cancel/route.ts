import { handler, idParam, jsonBody, parseOr400 } from "@/server/http";
import { reasonSchema } from "@/lib/validation/booking";
import { cancelBooking } from "@/server/services/booking.service";

export async function POST(req: Request, ctx: RouteContext<"/api/v1/bookings/[bookingId]/cancel">) {
  const { bookingId } = await ctx.params;
  return handler({ auth: true }, async ({ user, meta }) => {
    const { reason } = parseOr400(reasonSchema, await jsonBody(req));
    await cancelBooking(user, idParam(bookingId), reason, meta);
    return Response.json({ ok: true });
  })(req);
}
