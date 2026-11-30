import { handler, idParam } from "@/server/http";
import { getDetail } from "@/server/services/booking.service";

export async function GET(req: Request, ctx: RouteContext<"/api/v1/bookings/[bookingId]">) {
  const { bookingId } = await ctx.params;
  return handler({ auth: true }, async ({ user }) => Response.json(await getDetail(user, idParam(bookingId))))(req);
}
