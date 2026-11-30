import "server-only";
import { appOrigins } from "@/env";
import { NotFoundError } from "@/server/errors";
import { logSecurityEvent } from "./events";

/** CSRF defence for non-GET route handlers (SECURITY.md S11). Server Actions get this check from Next itself. */
export async function assertSameOrigin(req: Request) {
  if (req.method === "GET" || req.method === "HEAD") return;
  const origin = req.headers.get("origin");
  if (!origin || !appOrigins.includes(origin)) {
    await logSecurityEvent("csrf_blocked", { path: new URL(req.url).pathname });
    throw new NotFoundError();
  }
}
