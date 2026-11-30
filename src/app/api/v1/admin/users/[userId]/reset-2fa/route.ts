import { handler, idParam } from "@/server/http";
import * as ua from "@/server/services/user-admin.service";

export async function POST(req: Request, ctx: RouteContext<"/api/v1/admin/users/[userId]/reset-2fa">) {
  const { userId } = await ctx.params;
  return handler({ auth: true }, async ({ req: r, user, meta }) => {
    const id = idParam(userId);
    void r;
    await ua.resetTwoFactor(user, id, meta);
    return Response.json({ ok: true });
  })(req);
}
