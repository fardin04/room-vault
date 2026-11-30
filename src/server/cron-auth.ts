import "server-only";
import { env } from "@/env";
import { safeEqual } from "@/server/crypto/tokens";
import { toErrorResponse } from "@/server/errors";

/** Cron endpoints (SECURITY.md S20): Bearer CRON_SECRET compared in constant time. Not browser-callable, so no origin check. */
export function cronHandler(job: () => Promise<unknown>) {
  return async (req: Request) => {
    const header = req.headers.get("authorization") ?? "";
    if (!safeEqual(header, `Bearer ${env.CRON_SECRET}`)) {
      return Response.json({ error: { code: "UNAUTHENTICATED", message: "Unauthorized." } }, { status: 401 });
    }
    try {
      return Response.json({ ok: true, ...(await job()) as object });
    } catch (e) {
      return toErrorResponse(e);
    }
  };
}
