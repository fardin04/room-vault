import "server-only";
import { env } from "@/env";

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/** Server-side Turnstile check (SECURITY.md S8). Fixed endpoint only, never a user-supplied URL. */
export async function verifyTurnstile(token: string | null | undefined, ip: string): Promise<boolean> {
  if (!env.TURNSTILE_SECRET_KEY) {
    if (process.env.VERCEL_ENV === "production") throw new Error("TURNSTILE_SECRET_KEY is required in production");
    return true; // shortcut: captcha skipped in local dev without keys; set the Cloudflare test keys to exercise it.
  }
  if (!token) return false;
  try {
    const res = await fetch(VERIFY_URL, {
      method: "POST",
      body: new URLSearchParams({ secret: env.TURNSTILE_SECRET_KEY, response: token, remoteip: ip }),
      signal: AbortSignal.timeout(5000),
    });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}
