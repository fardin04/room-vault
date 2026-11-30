"use server";

import { redirect } from "next/navigation";
import { emailOnlySchema, loginSchema, otpSchema, registerSchema, resetSchema, totpSchema } from "@/lib/validation/auth";
import { requestMeta } from "@/server/security/request";
import * as authService from "@/server/services/auth.service";
import { parseForm, str, toFormState, withValues, type FormState } from "./form-state";

const REGISTER_KEEP = ["name", "email", "role", "department", "universityId", "phone", "clubId", "clubPosition", "designation", "isClubModerator"];

const captcha = (fd: FormData) => str(fd, "cf-turnstile-response") ?? null;

export async function registerAction(_: FormState, fd: FormData): Promise<FormState> {
  const p = parseForm(registerSchema, {
    name: str(fd, "name"),
    email: str(fd, "email"),
    role: str(fd, "role"),
    department: str(fd, "department"),
    universityId: str(fd, "universityId"),
    phone: str(fd, "phone"),
    clubId: str(fd, "clubId") || undefined,
    clubPosition: str(fd, "clubPosition") || undefined,
    designation: str(fd, "designation"),
    isClubModerator: fd.get("isClubModerator") === "on",
    password: str(fd, "password"),
    confirmPassword: str(fd, "confirmPassword"),
  });
  if (!p.ok) return withValues(p.state, fd, REGISTER_KEEP);
  let next: string;
  try {
    next = await authService.register(p.value, captcha(fd), await requestMeta());
  } catch (e) {
    return withValues(toFormState(e), fd, REGISTER_KEEP);
  }
  redirect(next);
}

export async function verifyEmailAction(_: FormState, fd: FormData): Promise<FormState> {
  const p = parseForm(otpSchema, { email: str(fd, "email"), otp: str(fd, "otp") });
  if (!p.ok) return p.state;
  let next: string;
  try {
    next = await authService.verifyEmail(p.value.email, p.value.otp, await requestMeta());
  } catch (e) {
    return toFormState(e);
  }
  redirect(next);
}

export async function resendCodeAction(_: FormState, fd: FormData): Promise<FormState> {
  const p = parseForm(emailOnlySchema, { email: str(fd, "email") });
  if (!p.ok) return p.state;
  try {
    await authService.resendVerification(p.value.email, await requestMeta());
  } catch (e) {
    return toFormState(e);
  }
  return { message: "If this address is waiting for verification, a new code is on its way." };
}

export async function loginAction(_: FormState, fd: FormData): Promise<FormState> {
  const p = parseForm(loginSchema, { email: str(fd, "email"), password: str(fd, "password") });
  if (!p.ok) return withValues(p.state, fd, ["email"]);
  let next: string;
  try {
    next = await authService.login(p.value.email, p.value.password, captcha(fd), str(fd, "next") ?? null, await requestMeta());
  } catch (e) {
    return withValues(toFormState(e), fd, ["email"]);
  }
  redirect(next);
}

export async function loginSecondFactorAction(_: FormState, fd: FormData): Promise<FormState> {
  const p = parseForm(totpSchema, { code: str(fd, "code") });
  if (!p.ok) return p.state;
  try {
    await authService.verifySecondFactor(p.value.code, await requestMeta(), false);
  } catch (e) {
    return toFormState(e);
  }
  const next = str(fd, "next");
  redirect(next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard");
}

export async function forgotPasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const p = parseForm(emailOnlySchema, { email: str(fd, "email") });
  if (!p.ok) return p.state;
  let next: string;
  try {
    next = await authService.requestPasswordReset(p.value.email, captcha(fd), await requestMeta());
  } catch (e) {
    return toFormState(e);
  }
  redirect(next);
}

export async function resetPasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const p = parseForm(resetSchema, {
    email: str(fd, "email"),
    otp: str(fd, "otp"),
    password: str(fd, "password"),
    confirmPassword: str(fd, "confirmPassword"),
  });
  if (!p.ok) return p.state;
  let next: string;
  try {
    next = await authService.resetPassword(p.value.email, p.value.otp, p.value.password, await requestMeta());
  } catch (e) {
    return toFormState(e);
  }
  redirect(next);
}

export async function staffLoginAction(_: FormState, fd: FormData): Promise<FormState> {
  const p = parseForm(loginSchema, { email: str(fd, "email"), password: str(fd, "password") });
  if (!p.ok) return withValues(p.state, fd, ["email"]);
  let next: string;
  try {
    next = await authService.staffLogin(str(fd, "gateKey") ?? "", p.value.email, p.value.password, captcha(fd), await requestMeta());
  } catch (e) {
    return withValues(toFormState(e), fd, ["email"]);
  }
  redirect(next);
}

export async function staffSecondFactorAction(_: FormState, fd: FormData): Promise<FormState> {
  const p = parseForm(totpSchema, { code: str(fd, "code") });
  if (!p.ok) return p.state;
  try {
    await authService.verifySecondFactor(p.value.code, await requestMeta(), true);
  } catch (e) {
    return toFormState(e);
  }
  // The 2FA page decides what is next (forced password change, or the admin area).
  redirect(`/s/${str(fd, "gateKey") ?? ""}/2fa`);
}
