import { handler, idParam, parseOr400 } from "@/server/http";
import { isoDateKey } from "@/lib/validation/booking";
import { getRoomDay, todayKey } from "@/server/services/room.service";

// Public: blocks carry time, status and a generic label only.
export async function GET(req: Request, ctx: RouteContext<"/api/v1/rooms/[roomId]/availability">) {
  const { roomId } = await ctx.params;
  return handler({ auth: false }, async () => {
    const date = new URL(req.url).searchParams.get("date");
    const day = await getRoomDay(idParam(roomId), date ? parseOr400(isoDateKey, date) : todayKey());
    return Response.json({ date: day.dateKey, openTime: day.room.openTime, closeTime: day.room.closeTime, blocks: day.blocks });
  })(req);
}
