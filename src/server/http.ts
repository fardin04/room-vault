import "server-only";
import type { z } from "zod";
import { getSession, type SessionUser } from "@/server/auth/session";
import { NotFoundError, toErrorResponse, UnauthenticatedError, ValidationError } from "@/server/errors";
import { assertSameOrigin } from "@/server/security/origin";
import { requestMeta } from "@/server/security/request";

type Meta = Awaited<ReturnType<typeof requestMeta>>;

/** Wraps a route handler: CSRF origin check on writes, session (401 when required), one error mapper. */
export function handler<Auth extends boolean>(
  opts: { auth: Auth },
  fn: (ctx: { req: Request; user: Auth extends true ? SessionUser : SessionUser | null; meta: Meta }) => Promise<Response>,
) {
  return async (req: Request) => {
    try {
      await assertSameOrigin(req);
      const user = await getSession();
      if (opts.auth && (!user || user.status !== "active")) {
        // Staff API must not reveal that it exists (SECURITY.md S6): anonymous callers get 404, not 401.
        throw new URL(req.url).pathname.startsWith("/api/v1/admin") ? new NotFoundError() : new UnauthenticatedError();
      }
      return await fn({ req, user: user as Auth extends true ? SessionUser : SessionUser | null, meta: await requestMeta() });
    } catch (e) {
      return toErrorResponse(e);
    }
  };
}

export function parseOr400<T extends z.ZodType>(schema: T, data: unknown): z.infer<T> {
  const r = schema.safeParse(data);
  if (r.success) return r.data;
  const fields: Record<string, string[]> = {};
  for (const i of r.error.issues) (fields[String(i.path[0] ?? "body")] ??= []).push(i.message);
  throw new ValidationError(fields);
}

export async function jsonBody(req: Request): Promise<unknown> {
  if (!req.headers.get("content-type")?.includes("application/json")) throw new ValidationError({ body: ["Send JSON"] });
  try {
    return await req.json();
  } catch {
    throw new ValidationError({ body: ["Invalid JSON"] });
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Malformed ids are just "not found". */
export function idParam(v: string) {
  if (!UUID.test(v)) throw new NotFoundError();
  return v;
}
