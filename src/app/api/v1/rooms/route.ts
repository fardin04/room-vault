import { handler } from "@/server/http";
import { roomSearchSchema } from "@/lib/validation/booking";
import { searchRooms } from "@/server/services/room.service";

export const GET = handler({ auth: false }, async ({ req }) => {
  const q = roomSearchSchema.parse(Object.fromEntries(new URL(req.url).searchParams));
  return Response.json(await searchRooms(q));
});
