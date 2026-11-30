import "server-only";
import { APIError } from "better-auth/api";
import { isPasswordCompromised } from "better-auth/plugins/haveibeenpwned";
import { env } from "@/env";
import { auth } from "@/server/auth/auth";
import { burnPasswordCheck } from "@/server/auth/password";
import { isValidGateKey } from "@/server/auth/gate";
import { blindIndex, encryptField, piiAad } from "@/server/crypto/field-encryption";
import { emailHmac } from "@/server/crypto/hmac";
import { userRepo } from "@/server/db/repos/user.repo";
import { auditStandalone } from "@/server/audit/audit";
import { NotFoundError, ValidationError } from "@/server/errors";
import { enforceRateLimit } from "@/server/security/rate-limit";
import { clearFailures, isLocked, recordFailure } from "@/server/security/lockout";
import { logSecurityEvent } from "@/server/security/events";
import { verifyTurnstile } from "@/server/security/turnstile";
import { sendEmail } from "@/server/notify/email";
import { accountLockedEmail, staffSignInEmail } from "@/emails/templates";
import { formatDate, formatTime } from "@/lib/format";
import { isStaffRole, type Role } from "@/lib/rbac/permissions";
import type { z } from "zod";
import type { registerSchema } from "@/lib/validation/auth";

type Meta = { ip: string; userAgent: string; headers: Headers };
const GENERIC = "Invalid email or password.";
const fail = (field: string, message: string): never => {
  throw new ValidationError({ [field]: [message] }, message);
};
const apiCode = (e: unknown) => (e instanceof APIError ? String((e.body as { code?: string } | undefined)?.code ?? "") : "");

async function checkCaptcha(token: string | null, meta: Meta, path: string) {
  if (!(await verifyTurnstile(token, meta.ip))) {
    await logSecurityEvent("captcha_failed", { ip: meta.ip, path });
    fail("form", "Complete the security check and try again.");
  }
}

export async function rejectBreached(password: string, field = "password") {
  let breached = false;
  try {
    breached = await isPasswordCompromised(password);
  } catch {
    breached = false; // HIBP unreachable: do not block sign-up on a third-party outage
  }
  if (breached) fail(field, "This password appears in known data breaches. Choose a different one.");
}

/** Self-registration (LOGIC.md §2, SECURITY.md S2, S3, S9). Returns the page to continue on. */
export async function register(input: z.infer<typeof registerSchema>, captcha: string | null, meta: Meta) {
  await enforceRateLimit("registerIp", meta.ip, { ip: meta.ip, path: "/register" });
  await checkCaptcha(captcha, meta, "/register");
  await rejectBreached(input.password);
  const bidx = blindIndex(input.universityId);
  if (await userRepo.uniIdTaken(bidx)) fail("universityId", "This university ID is already registered.");
  if (input.clubId && !(await userRepo.activeClub(input.clubId))) fail("clubId", "Choose a club from the list.");

  const next = `/verify-email?email=${encodeURIComponent(input.email)}`;
  // Same response for an existing email, so registration never reveals which addresses have accounts.
  if (await userRepo.findByEmail(input.email)) return next;

  const res = await auth.api.signUpEmail({ body: { name: input.name, email: input.email, password: input.password }, headers: meta.headers });
  const id = res.user.id;
  try {
    await userRepo.update(id, {
      role: input.role,
      department: input.department,
      designation: input.role === "teacher" ? (input.designation ?? null) : null,
      clubId: input.role === "club_rep" || input.isClubModerator ? (input.clubId ?? null) : null,
      clubPosition: input.role === "club_rep" ? (input.clubPosition ?? null) : null,
      isClubModerator: input.role === "teacher" && input.isClubModerator,
      uniIdEnc: encryptField(input.universityId, piiAad("uni_id_enc", id)),
      uniIdBidx: bidx,
      phoneEnc: input.phone ? encryptField(input.phone, piiAad("phone_enc", id)) : null,
    });
  } catch (e) {
    await userRepo.delete(id); // never leave a half-created account (e.g. a university ID race)
    throw e;
  }
  await auditStandalone({ id, role: input.role }, "user.register", { targetType: "user", targetId: id, data: { role: input.role }, ip: meta.ip, userAgent: meta.userAgent });
  return next;
}

export async function verifyEmail(email: string, otp: string, meta: Meta) {
  await enforceRateLimit("otpVerifyEmail", emailHmac(email), { ip: meta.ip, path: "/verify-email" });
  try {
    await auth.api.verifyEmailOTP({ body: { email, otp }, headers: meta.headers });
  } catch {
    await logSecurityEvent("otp_failed", { ip: meta.ip, email, path: "/verify-email" });
    fail("otp", "That code is wrong or has expired.");
  }
  const u = await userRepo.findByEmail(email);
  if (u) await auditStandalone({ id: u.id, role: u.role }, "user.verify_email", { targetType: "user", targetId: u.id, ip: meta.ip, userAgent: meta.userAgent });
  return "/dashboard";
}

export async function resendVerification(email: string, meta: Meta) {
  await enforceRateLimit("otpSendEmail", emailHmac(email), { ip: meta.ip, path: "/verify-email" });
  const u = await userRepo.findByEmail(email);
  if (u && !u.emailVerified) await auth.api.sendVerificationOTP({ body: { email, type: "email-verification" }, headers: meta.headers });
}

async function onFailedPassword(email: string, meta: Meta, path: string, userId?: string, role?: Role) {
  await logSecurityEvent("login_failed", { ip: meta.ip, email, path });
  if (userId) await auditStandalone({ id: userId, role: role! }, "auth.login_failed", { targetType: "user", targetId: userId, ip: meta.ip, userAgent: meta.userAgent });
  if (await recordFailure(email)) {
    await logSecurityEvent("account_locked", { ip: meta.ip, email, path });
    if (userId) {
      await auditStandalone(null, "auth.account_locked", { targetType: "user", targetId: userId, ip: meta.ip });
      await sendEmail(email, accountLockedEmail(env.NEXT_PUBLIC_APP_URL, 15), "P0");
    }
  }
}

type SignInOutcome = { kind: "done"; userId: string; role: Role } | { kind: "two_factor" } | { kind: "verify_email" };

/** Shared password step for the public login and the staff gate. `staff` decides which accounts may use it. */
async function passwordStep(email: string, password: string, meta: Meta, path: string, staff: boolean): Promise<SignInOutcome> {
  await enforceRateLimit(staff ? "gateIp" : "loginIp", meta.ip, { ip: meta.ip, path });
  await enforceRateLimit("loginEmail", emailHmac(email), { ip: meta.ip, path });
  const u = await userRepo.findByEmail(email);
  // Wrong door (staff on /login, users on the gate), unknown email or locked account: same answer, same timing.
  if (!u || isStaffRole(u.role) !== staff || (await isLocked(email))) {
    await burnPasswordCheck(password);
    await onFailedPassword(email, meta, path, u?.id, u?.role);
    fail("form", GENERIC);
  }
  const user = u!;
  let res: Awaited<ReturnType<typeof auth.api.signInEmail>>;
  try {
    res = await auth.api.signInEmail({ body: { email, password }, headers: meta.headers });
  } catch (e) {
    if (apiCode(e) === "EMAIL_NOT_VERIFIED") {
      await auth.api.sendVerificationOTP({ body: { email, type: "email-verification" }, headers: meta.headers });
      return { kind: "verify_email" };
    }
    await onFailedPassword(email, meta, path, user.id, user.role);
    return fail("form", GENERIC);
  }
  if (user.status !== "active") {
    await auth.api.signOut({ headers: meta.headers }).catch(() => undefined);
    fail("form", "This account is suspended. Contact the RoomVault team.");
  }
  if ("twoFactorRedirect" in res && res.twoFactorRedirect) return { kind: "two_factor" };
  await clearFailures(email);
  await userRepo.update(user.id, { lastLoginAt: new Date() });
  await auditStandalone({ id: user.id, role: user.role }, "auth.login_success", { targetType: "user", targetId: user.id, ip: meta.ip, userAgent: meta.userAgent });
  return { kind: "done", userId: user.id, role: user.role };
}

const safeNext = (next: string | null | undefined) => (next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard");

export async function login(email: string, password: string, captcha: string | null, next: string | null, meta: Meta) {
  await checkCaptcha(captcha, meta, "/login");
  const r = await passwordStep(email, password, meta, "/login", false);
  if (r.kind === "verify_email") return `/verify-email?email=${encodeURIComponent(email)}`;
  if (r.kind === "two_factor") return `/login/2fa?next=${encodeURIComponent(safeNext(next))}`;
  return safeNext(next);
}

export async function staffLogin(gateKey: string, email: string, password: string, captcha: string | null, meta: Meta) {
  if (!isValidGateKey(gateKey)) {
    await logSecurityEvent("gate_probe", { ip: meta.ip, path: "/s/[gateKey]" });
    throw new NotFoundError();
  }
  await checkCaptcha(captcha, meta, "/s/[gateKey]");
  const r = await passwordStep(email, password, meta, "/s/[gateKey]", true);
  if (r.kind === "done") await notifyStaffSignIn(email, meta); // first sign-in, 2FA enrolment comes next
  return `/s/${gateKey}/2fa`;
}

async function notifyStaffSignIn(email: string, meta: Meta) {
  const now = new Date();
  await sendEmail(email, staffSignInEmail(`${formatDate(now)}, ${formatTime(now)}`, meta.userAgent), "P0").catch(() => false);
}

/** Second step after a password sign-in on an account with 2FA. Accepts a TOTP code or a backup code. */
export async function verifySecondFactor(code: string, meta: Meta, staff: boolean) {
  let res: { user?: { id: string; email: string } } | null = null;
  try {
    res = /^\d{6}$/.test(code)
      ? await auth.api.verifyTOTP({ body: { code }, headers: meta.headers })
      : await auth.api.verifyBackupCode({ body: { code }, headers: meta.headers });
  } catch {
    await logSecurityEvent("totp_failed", { ip: meta.ip, path: staff ? "/s/[gateKey]/2fa" : "/login/2fa" });
    fail("code", "That code is not valid. Check your authenticator app and try again.");
  }
  const u = res?.user ? await userRepo.findById(res.user.id) : null;
  if (!u || isStaffRole(u.role) !== staff) {
    await auth.api.signOut({ headers: meta.headers }).catch(() => undefined);
    throw new NotFoundError();
  }
  await clearFailures(u.email);
  await userRepo.update(u.id, { lastLoginAt: new Date() });
  await auditStandalone({ id: u.id, role: u.role }, "auth.login_success", { targetType: "user", targetId: u.id, data: { secondFactor: true }, ip: meta.ip, userAgent: meta.userAgent });
  if (staff) await notifyStaffSignIn(u.email, meta);
}

export async function requestPasswordReset(email: string, captcha: string | null, meta: Meta) {
  await checkCaptcha(captcha, meta, "/forgot-password");
  await enforceRateLimit("otpSendEmail", emailHmac(email), { ip: meta.ip, path: "/forgot-password" });
  const u = await userRepo.findByEmail(email);
  // Staff reset through the system owner; the response is the same either way.
  if (u && !isStaffRole(u.role)) await auth.api.requestPasswordResetEmailOTP({ body: { email }, headers: meta.headers });
  return `/reset-password?email=${encodeURIComponent(email)}`;
}

export async function resetPassword(email: string, otp: string, password: string, meta: Meta) {
  await enforceRateLimit("otpVerifyEmail", emailHmac(email), { ip: meta.ip, path: "/reset-password" });
  await rejectBreached(password);
  try {
    await auth.api.resetPasswordEmailOTP({ body: { email, otp, password }, headers: meta.headers });
  } catch {
    await logSecurityEvent("otp_failed", { ip: meta.ip, email, path: "/reset-password" });
    fail("otp", "That code is wrong or has expired.");
  }
  const u = await userRepo.findByEmail(email);
  if (u) {
    await clearFailures(email);
    await auditStandalone({ id: u.id, role: u.role }, "user.password_reset", { targetType: "user", targetId: u.id, ip: meta.ip, userAgent: meta.userAgent });
  }
  return "/login?reset=1";
}



/** Clubs offered on the registration form. */
export const listClubs = () => userRepo.listActiveClubs();

/** The hidden staff gateway page: a wrong key is a probe and gets the normal 404 (SECURITY.md S5). */
export async function checkGatePage(key: string, ip: string) {
  if (isValidGateKey(key)) return true;
  await logSecurityEvent("gate_probe", { ip, path: "/s/[gateKey]" });
  return false;
}
