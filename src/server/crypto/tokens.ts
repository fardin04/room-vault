import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const randomToken = (bytes = 32) => randomBytes(bytes).toString("base64url");
export const sha256Hex = (value: string) => createHash("sha256").update(value).digest("hex");

/** Constant-time string compare; lengths are compared on fixed-size digests so length is not leaked. */
export function safeEqual(a: string, b: string) {
  const da = createHash("sha256").update(a).digest();
  const db = createHash("sha256").update(b).digest();
  return timingSafeEqual(da, db) && a.length === b.length;
}
