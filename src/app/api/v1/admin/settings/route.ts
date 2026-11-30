import { handler, jsonBody, parseOr400 } from "@/server/http";
import * as sys from "@/server/services/admin-system.service";
import * as v from "@/lib/validation/admin";

export const GET = handler({ auth: true }, async ({ user }) => Response.json(await sys.getPolicyForEdit(user)));

export const PUT = handler({ auth: true }, async ({ req, user, meta }) => {
  await sys.savePolicy(user, parseOr400(v.policySchema, await jsonBody(req)), meta);
  return Response.json({ ok: true });
});
