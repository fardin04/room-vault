import { handler, jsonBody, parseOr400 } from "@/server/http";
import { slotSchema } from "@/lib/validation/booking";
import { enforceRateLimit } from "@/server/security/rate-limit";
import { checkSlot } from "@/server/services/booking.service";

export const POST = handler({ auth: true }, async ({ req, user, meta }) => {
  await enforceRateLimit("availability", user.id, { ip: meta.ip, path: "/api/v1/availability/check" });
  const slot = parseOr400(slotSchema, await jsonBody(req));
  return Response.json(await checkSlot(user, slot));
});
