import "server-only";
import { emailHmac } from "@/server/crypto/hmac";
import { kv } from "./store";

// SECURITY.md S7: 5 failed password/TOTP attempts in 15 min lock the account for 15 min;
// a second lockout within 24 h locks it for 1 hour.
const MAX_FAILS = 5;
const FAIL_WINDOW = 15 * 60;
const FIRST_LOCK = 15 * 60;
const REPEAT_LOCK = 60 * 60;

export async function isLocked(email: string) {
  return (await kv.get(`lock:${emailHmac(email)}`)) !== null;
}

/** Records a failure. Returns true when this failure triggered a new lock. */
export async function recordFailure(email: string): Promise<boolean> {
  const id = emailHmac(email);
  const fails = await kv.incr(`fail:${id}`, FAIL_WINDOW);
  if (fails < MAX_FAILS) return false;
  const repeat = (await kv.get(`locked24:${id}`)) !== null;
  await kv.set(`lock:${id}`, "1", repeat ? REPEAT_LOCK : FIRST_LOCK);
  await kv.set(`locked24:${id}`, "1", 24 * 60 * 60);
  await kv.del(`fail:${id}`);
  return true;
}

export async function clearFailures(email: string) {
  await kv.del(`fail:${emailHmac(email)}`);
}

/** Super admin unlock. */
export async function unlock(email: string) {
  const id = emailHmac(email);
  await Promise.all([kv.del(`lock:${id}`), kv.del(`fail:${id}`)]);
}
