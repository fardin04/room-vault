import { handler } from "@/server/http";
import * as auditSec from "@/server/services/audit-security.service";

export const GET = handler({ auth: true }, async ({ user }) => Response.json(await auditSec.securityOverview(user)));
