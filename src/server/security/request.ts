import "server-only";
import { headers } from "next/headers";

/** Client IP and user agent of the current request (Vercel sets x-forwarded-for). Never stored raw. */
export async function requestMeta() {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "0.0.0.0";
  return { ip, userAgent: (h.get("user-agent") ?? "").slice(0, 200), headers: h };
}
