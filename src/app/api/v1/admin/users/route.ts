import { z } from "zod";
import { handler, jsonBody, parseOr400 } from "@/server/http";
import * as ua from "@/server/services/user-admin.service";
import * as v from "@/lib/validation/admin";

export const GET = handler({ auth: true }, async ({ req, user }) => {
  const q = new URL(req.url).searchParams;
  const role = z.enum(["student", "club_rep", "teacher", "admin", "super_admin"]).optional().catch(undefined).parse(q.get("role") ?? undefined);
  const status = z.enum(["active", "suspended"]).optional().catch(undefined).parse(q.get("status") ?? undefined);
  const verified = q.get("verified") === "true" ? true : q.get("verified") === "false" ? false : undefined;
  return Response.json({ users: await ua.searchUsers(user, { q: q.get("q")?.slice(0, 100) || undefined, role, status, verified }) });
});

export const POST = handler({ auth: true }, async ({ req, user, meta }) => {
  const r = await ua.createAdmin(user, parseOr400(v.createAdminSchema, await jsonBody(req)), meta);
  return Response.json({ id: r.id, emailed: r.tempPassword === null }, { status: 201 });
});
