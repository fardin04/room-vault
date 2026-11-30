import { handler, jsonBody, parseOr400 } from "@/server/http";
import * as ab from "@/server/services/admin-booking.service";
import * as av from "@/server/services/admin-view.service";
import * as bv from "@/lib/validation/booking";

export const GET = handler({ auth: true }, async ({ req, user }) => {
  const q = new URL(req.url).searchParams;
  const date = bv.isoDateKey.catch(new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10)).parse(q.get("date") ?? "");
  return Response.json(await av.calendar(user, date, q.get("view") === "week" ? "week" : "day"));
});

export const POST = handler({ auth: true }, async ({ req, user, meta }) => {
  const b = await ab.createDirect(user, parseOr400(bv.createBookingSchema, await jsonBody(req)), meta);
  return Response.json({ booking: { id: b.id, code: b.code, status: b.status } }, { status: 201 });
});
