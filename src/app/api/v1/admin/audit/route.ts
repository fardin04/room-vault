import { handler } from "@/server/http";
import * as auditSec from "@/server/services/audit-security.service";
import * as v from "@/lib/validation/admin";

export const GET = handler({ auth: true }, async ({ req, user }) => {
  const f = v.auditFilterSchema.parse(Object.fromEntries(new URL(req.url).searchParams));
  return Response.json(await auditSec.listAudit(user, f));
});
