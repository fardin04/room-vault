import { handler } from "@/server/http";
import { myBookingsSchema } from "@/lib/validation/booking";
import { listMine } from "@/server/services/booking.service";

export const GET = handler({ auth: true }, async ({ req, user }) => {
  const q = myBookingsSchema.parse(Object.fromEntries(new URL(req.url).searchParams));
  return Response.json(await listMine(user, q.status, q.page));
});
