import "server-only";
import { env } from "@/env";
import { safeEqual } from "@/server/crypto/tokens";

/** Constant-time check of the hidden staff gateway key (SECURITY.md S5). */
export const isValidGateKey = (key: string | undefined | null) => typeof key === "string" && safeEqual(key, env.STAFF_GATE_KEY);
