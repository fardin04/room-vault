import { handler, jsonBody, parseOr400 } from "@/server/http";
import { createBookingSchema } from "@/lib/validation/booking";
import { createBooking } from "@/server/services/booking.service";

export const POST = handler({ auth: true }, async ({ req, user, meta }) => {
  const input = parseOr400(createBookingSchema, await jsonBody(req));
  const b = await createBooking(user, input, meta);
  return Response.json({ booking: { id: b.id, code: b.code, status: b.status, start: b.startAt, end: b.endAt } }, { status: 201 });
});
