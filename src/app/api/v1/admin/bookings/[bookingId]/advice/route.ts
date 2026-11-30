import { handler, idParam } from "@/server/http";
import { adviseRequest } from "@/server/services/ai-advisor.service";

/** POST: runs the slot advisor on demand (calls an external API and writes an audit entry, so not a GET). */
export async function POST(req: Request, ctx: RouteContext<"/api/v1/admin/bookings/[bookingId]/advice">) {
  const { bookingId } = await ctx.params;
  return handler({ auth: true }, async ({ user, meta }) => Response.json(await adviseRequest(user, idParam(bookingId), meta)))(req);
}
