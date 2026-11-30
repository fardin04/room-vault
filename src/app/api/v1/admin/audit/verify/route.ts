import { handler } from "@/server/http";
import * as auditSec from "@/server/services/audit-security.service";

export const POST = handler({ auth: true }, async ({ user, meta }) => Response.json(await auditSec.verifyAudit(user, meta)));
