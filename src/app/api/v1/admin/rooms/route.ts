import { handler, jsonBody, parseOr400 } from "@/server/http";
import * as sys from "@/server/services/admin-system.service";
import * as v from "@/lib/validation/admin";

export const GET = handler({ auth: true }, async ({ user }) => Response.json({ rooms: await sys.listAllRooms(user) }));

export const POST = handler({ auth: true }, async ({ req, user, meta }) => {
  const room = await sys.saveRoom(user, null, parseOr400(v.roomSchema, await jsonBody(req)), meta);
  return Response.json({ room }, { status: 201 });
});
