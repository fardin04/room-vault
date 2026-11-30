import { handler, idParam, jsonBody, parseOr400 } from "@/server/http";
import * as ua from "@/server/services/user-admin.service";
import * as v from "@/lib/validation/admin";

export async function GET(req: Request, ctx: RouteContext<"/api/v1/admin/users/[userId]">) {
  const { userId } = await ctx.params;
  return handler({ auth: true }, async ({ req: r, user, meta }) => {
    const id = idParam(userId);
    void r;
    const u = await ua.getUserDetail(user, id, meta);
    return Response.json({
      user: { id: u.id, name: u.name, email: u.email, role: u.role, status: u.status, department: u.department, clubName: u.clubName, clubVerified: u.clubVerified, twoFactorEnabled: u.twoFactorEnabled, universityId: u.universityId, phone: u.phone, locked: u.locked },
    });
  })(req);
}

export async function PATCH(req: Request, ctx: RouteContext<"/api/v1/admin/users/[userId]">) {
  const { userId } = await ctx.params;
  return handler({ auth: true }, async ({ req: r, user, meta }) => {
    const id = idParam(userId);
    void r;
    await ua.updateUser(user, id, parseOr400(v.userUpdateSchema, await jsonBody(r)), meta);
    return Response.json({ ok: true });
  })(req);
}
