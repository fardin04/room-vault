import "server-only";
import { createHmac } from "node:crypto";
import { env } from "@/env";

const ipKey = Buffer.from(env.IP_HMAC_KEY, "base64");

/** IPs and emails are stored only as keyed hashes: enough to correlate attacks, useless to identify people. */
export const ipHmac = (ip: string) => createHmac("sha256", ipKey).update(ip).digest("hex");
export const emailHmac = (email: string) => createHmac("sha256", ipKey).update(`email:${email.trim().toLowerCase()}`).digest("hex");
