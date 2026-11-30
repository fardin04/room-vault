import "server-only";
import { z } from "zod";

const base64Key = z.string().refine((v) => Buffer.from(v, "base64").length === 32, "must be 32 bytes, base64");
const optional = z.string().min(1).optional();

// Phase 1 keys are required. Later-phase keys stay optional until their phase makes them required.
const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

  // Phase 1
  DATABASE_URL: z.url(),
  DATABASE_URL_UNPOOLED: z.url().optional(),
  // Both URLs live in the env file; the app picks one by where it runs (see appUrl below).
  APP_URL_LOCAL: z.url().default("http://localhost:3000"),
  APP_URL_PRODUCTION: z.url().default("https://room-vault.vercel.app"),
  TZ_APP: z.literal("Asia/Dhaka").default("Asia/Dhaka"),
  ENCRYPTION_KEYS: z
    .string()
    .transform((s, ctx) => {
      try {
        return z.record(z.string(), base64Key).parse(JSON.parse(s));
      } catch {
        ctx.addIssue({ code: "custom", message: 'must be JSON like {"v1":"<base64 32 bytes>"}' });
        return z.NEVER;
      }
    }),
  ENCRYPTION_ACTIVE_KEY: z.string().min(1),
  BLIND_INDEX_KEY: base64Key,
  AUDIT_HMAC_KEY: base64Key,
  IP_HMAC_KEY: base64Key,
  STAFF_GATE_KEY: z.string().regex(/^[A-Za-z0-9]{16,}$/, "16+ letters/digits"),
  CRON_SECRET: z.string().min(32),

  // Phase 2 (auth secret required; the rest are required in production, checked where they are used)
  BETTER_AUTH_SECRET: z.string().min(32),
  UPSTASH_REDIS_REST_URL: z.url().optional(),
  UPSTASH_REDIS_REST_TOKEN: optional,
  EMAIL_PROVIDER: z.enum(["resend", "gmail"]).default("gmail"),
  EMAIL_FROM: optional,
  RESEND_API_KEY: optional,
  GMAIL_USER: optional,
  GMAIL_APP_PASSWORD: optional,
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: optional,
  TURNSTILE_SECRET_KEY: optional,
  SEED_SUPER_ADMIN_EMAIL: optional,
  SEED_SUPER_ADMIN_PASSWORD: optional,
  SEED_DEMO_PASSWORD: optional,

  // Phase 5
  PUSHER_APP_ID: optional,
  PUSHER_KEY: optional,
  PUSHER_SECRET: optional,
  PUSHER_CLUSTER: z.string().default("ap1"),
  NEXT_PUBLIC_PUSHER_KEY: optional,
  NEXT_PUBLIC_PUSHER_CLUSTER: z.string().default("ap1"),

  // Extension: AI slot advisor (Google AI Studio free tier). Without a key the advisor uses its template.
  GEMINI_API_KEY: optional,
  GEMINI_MODEL: z.string().regex(/^[a-z0-9.-]+$/).default("gemini-3.1-flash-lite"),
});

// An empty `KEY=` line in an env file means "not set".
const parsed = schema.safeParse(Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== "")));
if (!parsed.success) {
  // Names only; never print values.
  const problems = parsed.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n");
  throw new Error(`Invalid environment variables:\n${problems}`);
}
if (!parsed.data.ENCRYPTION_KEYS[parsed.data.ENCRYPTION_ACTIVE_KEY]) {
  throw new Error("Invalid environment variables:\n  ENCRYPTION_ACTIVE_KEY: not a key in ENCRYPTION_KEYS");
}

export const env = parsed.data;

/** The app's own base URL: the production domain on Vercel, localhost everywhere else. No manual switching. */
export const appUrl = new URL(process.env.VERCEL ? env.APP_URL_PRODUCTION : env.APP_URL_LOCAL).origin;

/**
 * Origins allowed for sign-in and state-changing requests: the chosen app URL, plus localhost when not on
 * Vercel and the deployment's own URL on Vercel preview builds.
 */
export const appOrigins: string[] = [
  ...new Set(
    [appUrl, process.env.VERCEL ? null : env.APP_URL_LOCAL, process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null]
      .filter((u): u is string => Boolean(u))
      .map((u) => new URL(u).origin),
  ),
];
