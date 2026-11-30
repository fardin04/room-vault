import { handler, idParam } from "@/server/http";
import { getRoomDay, todayKey } from "@/server/services/room.service";

export async function GET(req: Request, ctx: RouteContext<"/api/v1/rooms/[roomId]">) {
  const { roomId } = await ctx.params;
  return handler({ auth: false }, async () => Response.json({ room: (await getRoomDay(idParam(roomId), todayKey())).room }))(req);
}
