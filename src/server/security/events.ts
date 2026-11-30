import "server-only";
import { db } from "@/server/db/client";
import { securityEvents } from "@/server/db/schema";
import { emailHmac, ipHmac } from "@/server/crypto/hmac";
import { realtime } from "@/server/notify/realtime";

export type SecurityEventType =
  | "login_failed"
  | "account_locked"
  | "rate_limited"
  | "forbidden_access"
  | "gate_probe"
  | "captcha_failed"
  | "otp_failed"
  | "csrf_blocked"
  | "totp_failed";

/** Never throws: a failed security log must not break the request it describes. */
export async function logSecurityEvent(
  type: SecurityEventType,
  opts: { ip?: string; email?: string; path?: string; meta?: Record<string, unknown> } = {},
) {
  try {
    await db.insert(securityEvents).values({
      type,
      ipHmac: opts.ip ? ipHmac(opts.ip) : null,
      emailHmac: opts.email ? emailHmac(opts.email) : null,
      path: opts.path?.slice(0, 200),
      meta: opts.meta ?? {},
    });
    await realtime.security(type);
  } catch (e) {
    console.error("[security-event] failed to record", type, e instanceof Error ? e.message : "");
  }
}
