import "server-only";
import { can, type Permission, type Role } from "@/lib/rbac/permissions";
import { NotFoundError } from "@/server/errors";

/** First line of every service function (SECURITY.md S6). Unauthorised looks like "not found". */
export function assertCan(actor: { role: Role; status: string } | null | undefined, p: Permission): asserts actor {
  if (!can(actor, p)) throw new NotFoundError();
}
