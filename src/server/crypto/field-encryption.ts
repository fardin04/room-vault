import "server-only";
import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";
import { env } from "@/env";

// AES-256-GCM field encryption (SECURITY.md S2). Format: <keyVersion>:<iv>:<tag>:<ciphertext>, base64url.
// AAD binds a ciphertext to its row and column ("user:uni_id_enc:<userId>"), so a copied value fails to decrypt.

const keys = Object.fromEntries(
  Object.entries(env.ENCRYPTION_KEYS).map(([v, k]) => [v, Buffer.from(k, "base64")]),
) as Record<string, Buffer>;
const b64 = (b: Buffer) => b.toString("base64url");

export function encryptField(plain: string, aad: string, keyVersion = env.ENCRYPTION_ACTIVE_KEY): string {
  const key = keys[keyVersion];
  if (!key) throw new Error("Unknown encryption key version");
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  c.setAAD(Buffer.from(aad));
  const ct = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [keyVersion, b64(iv), b64(c.getAuthTag()), b64(ct)].join(":");
}

/** Throws if the ciphertext, tag or AAD was tampered with. */
export function decryptField(payload: string, aad: string): string {
  const [v, iv, tag, ct] = payload.split(":");
  const key = keys[v];
  if (!key || !iv || !tag || !ct) throw new Error("Malformed or unknown ciphertext");
  const d = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"));
  d.setAAD(Buffer.from(aad));
  d.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([d.update(Buffer.from(ct, "base64url")), d.final()]).toString("utf8");
}

/** True when the value was written with an older key and should be re-encrypted. */
export const needsRotation = (payload: string) => payload.split(":")[0] !== env.ENCRYPTION_ACTIVE_KEY;

/** HMAC blind index: uniqueness and lookup without storing the plain value. */
export const blindIndex = (value: string) =>
  createHmac("sha256", Buffer.from(env.BLIND_INDEX_KEY, "base64")).update(value.trim().toUpperCase()).digest("hex");

export const piiAad = (column: "uni_id_enc" | "phone_enc", userId: string) => `user:${column}:${userId}`;
