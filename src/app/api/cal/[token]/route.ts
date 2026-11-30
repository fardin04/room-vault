import { NotFoundError, toErrorResponse } from "@/server/errors";
import { feedIcs } from "@/server/services/calendar.service";

export const dynamic = "force-dynamic";

// Calendar apps fetch this without cookies: the unguessable token in the URL is the credential.
export async function GET(_req: Request, ctx: RouteContext<"/api/cal/[token]">) {
  try {
    const { token } = await ctx.params;
    const body = await feedIcs(token);
    return new Response(body, { headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "private, max-age=300" } });
  } catch (e) {
    return e instanceof NotFoundError ? new Response("Not found", { status: 404 }) : toErrorResponse(e);
  }
}
