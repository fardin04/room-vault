import { handler, jsonBody, parseOr400 } from "@/server/http";
import * as sys from "@/server/services/admin-system.service";
import * as v from "@/lib/validation/admin";

export const GET = handler({ auth: true }, async ({ user }) => Response.json({ clubs: await sys.listClubs(user) }));

export const POST = handler({ auth: true }, async ({ req, user, meta }) => {
  await sys.saveClub(user, null, parseOr400(v.clubSchema, await jsonBody(req)), meta);
  return Response.json({ ok: true }, { status: 201 });
});
