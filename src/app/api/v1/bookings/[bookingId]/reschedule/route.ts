import { handler, idParam, jsonBody, parseOr400 } from "@/server/http";
import { rescheduleSchema } from "@/lib/validation/booking";
import { rescheduleByUser } from "@/server/services/booking.service";

export async function POST(req: Request, ctx: RouteContext<"/api/v1/bookings/[bookingId]/reschedule">) {
  const { bookingId } = await ctx.params;
  return handler({ auth: true }, async ({ user, meta }) => {
    await rescheduleByUser(user, idParam(bookingId), parseOr400(rescheduleSchema, await jsonBody(req)), meta);
    return Response.json({ ok: true });
  })(req);
}
