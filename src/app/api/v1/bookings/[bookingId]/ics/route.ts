import { handler, idParam } from "@/server/http";
import { bookingIcs } from "@/server/services/calendar.service";

export async function GET(req: Request, ctx: RouteContext<"/api/v1/bookings/[bookingId]/ics">) {
  const { bookingId } = await ctx.params;
  return handler({ auth: true }, async ({ user }) => {
    const f = await bookingIcs(user, idParam(bookingId));
    return new Response(f.body, {
      headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": `attachment; filename="${f.filename}"`, "Cache-Control": "private, no-store" },
    });
  })(req);
}
