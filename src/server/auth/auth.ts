import "server-only";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { emailOTP } from "better-auth/plugins/email-otp";
import { twoFactor } from "better-auth/plugins/two-factor";
import { appOrigins, env } from "@/env";
import { db } from "@/server/db/client";
import { account, session, twoFactor as twoFactorTable, user, verification } from "@/server/db/schema";
import { sendEmail } from "@/server/notify/email";
import { otpEmail } from "@/emails/templates";
import { STAFF_DOMAIN, STUDENT_DOMAIN, emailDomain } from "@/lib/validation/auth";
import { hashPassword, verifyPassword } from "./password";

// Better Auth is only called server-side through auth.api.* from our server actions (no public /api/auth route),
// so validation, Turnstile, rate limits, lockout, the staff gate and audit all run in our code first.
export const auth = betterAuth({
  appName: "RoomVault",
  baseURL: env.BETTER_AUTH_URL ?? env.NEXT_PUBLIC_APP_URL,
  secret: env.BETTER_AUTH_SECRET,
  trustedOrigins: appOrigins,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: { user, session, account, verification, twoFactor: twoFactorTable },
  }),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    autoSignIn: false,
    minPasswordLength: 10,
    maxPasswordLength: 128,
    revokeSessionsOnPasswordReset: true,
    password: { hash: hashPassword, verify: verifyPassword },
  },
  emailVerification: { autoSignInAfterVerification: true },
  user: {
    additionalFields: {
      role: { type: "string", input: false, defaultValue: "student" },
      status: { type: "string", input: false, defaultValue: "active" },
      department: { type: "string", input: false, defaultValue: "" },
      clubVerified: { type: "boolean", input: false, defaultValue: false },
      mustChangePassword: { type: "boolean", input: false, defaultValue: false },
    },
  },
  session: { expiresIn: 7 * 24 * 60 * 60, updateAge: 24 * 60 * 60 },
  // We rate-limit in our own actions with Upstash (SECURITY.md S7).
  rateLimit: { enabled: false },
  advanced: {
    cookiePrefix: "roomvault",
    useSecureCookies: process.env.NODE_ENV === "production",
  },
  databaseHooks: {
    user: {
      create: {
        // Defence in depth: whatever calls sign-up, only PU addresses can ever become users.
        before: async (u) => {
          const email = u.email.trim().toLowerCase();
          if (![STUDENT_DOMAIN, STAFF_DOMAIN].includes(emailDomain(email))) {
            throw new APIError("BAD_REQUEST", { message: "Use your PU email address." });
          }
          return { data: { ...u, email } };
        },
      },
    },
  },
  plugins: [
    emailOTP({
      otpLength: 6,
      expiresIn: 10 * 60,
      allowedAttempts: 5,
      storeOTP: "hashed",
      sendVerificationOnSignUp: true,
      overrideDefaultEmailVerification: true,
      async sendVerificationOTP({ email, otp, type }) {
        await sendEmail(email, otpEmail(otp, type === "forget-password" ? "reset" : "verify"), "P0");
      },
    }),
    twoFactor({
      issuer: "RoomVault",
      backupCodeOptions: { amount: 10 },
      accountLockout: { maxFailedAttempts: 5, durationSeconds: 15 * 60 },
    }),
    nextCookies(), // must stay last: sets cookies from auth.api calls inside server actions
  ],
});

export type AuthSession = typeof auth.$Infer.Session;
