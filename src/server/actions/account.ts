"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { changePasswordSchema, passwordOnlySchema, totpSchema } from "@/lib/validation/auth";
import { getSession } from "@/server/auth/session";
import { requestMeta } from "@/server/security/request";
import * as account from "@/server/services/account.service";
import { parseForm, str, toFormState, type FormState } from "./form-state";

export type SetupState = FormState & { qr?: string; secret?: string; backupCodes?: string[] };

async function actor() {
  const u = await getSession();
  if (!u) redirect("/login");
  return u;
}

export async function startTwoFactorAction(_: SetupState, fd: FormData): Promise<SetupState> {
  const u = await actor();
  const p = parseForm(passwordOnlySchema, { password: str(fd, "password") });
  if (!p.ok) return p.state;
  try {
    return await account.startTwoFactorSetup(u, p.value.password, await requestMeta());
  } catch (e) {
    return toFormState(e);
  }
}

export async function confirmTwoFactorAction(prev: SetupState, fd: FormData): Promise<SetupState> {
  const u = await actor();
  const p = parseForm(totpSchema, { code: str(fd, "code") });
  if (!p.ok) return { ...prev, ...p.state };
  try {
    await account.confirmTwoFactorSetup(u, p.value.code, await requestMeta());
  } catch (e) {
    return { ...prev, ...toFormState(e) };
  }
  revalidatePath("/settings/security");
  const back = str(fd, "returnTo");
  redirect(back && back.startsWith("/") && !back.startsWith("//") ? back : "/settings/security?2fa=on");
}

export async function disableTwoFactorAction(_: FormState, fd: FormData): Promise<FormState> {
  const u = await actor();
  const p = parseForm(passwordOnlySchema, { password: str(fd, "password") });
  if (!p.ok) return p.state;
  try {
    await account.disableTwoFactor(u, p.value.password, await requestMeta());
  } catch (e) {
    return toFormState(e);
  }
  revalidatePath("/settings/security");
  return { message: "Two-step sign-in is off." };
}

export async function changePasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const u = await actor();
  const p = parseForm(changePasswordSchema, {
    currentPassword: str(fd, "currentPassword"),
    password: str(fd, "password"),
    confirmPassword: str(fd, "confirmPassword"),
  });
  if (!p.ok) return p.state;
  try {
    await account.changePassword(u, p.value.currentPassword, p.value.password, await requestMeta());
  } catch (e) {
    return toFormState(e);
  }
  const back = str(fd, "returnTo");
  if (back && back.startsWith("/") && !back.startsWith("//")) redirect(back);
  return { message: "Password changed. Other devices were signed out." };
}

export async function revokeSessionAction(_: FormState, fd: FormData): Promise<FormState> {
  const u = await actor();
  const id = z.string().min(1).max(100).safeParse(str(fd, "sessionId"));
  if (!id.success) return { error: "Choose a session." };
  try {
    await account.revokeSession(u, id.data, await requestMeta());
  } catch (e) {
    return toFormState(e);
  }
  revalidatePath("/settings/security");
  return { message: "Session ended." };
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- useActionState passes the previous state
export async function revokeOtherSessionsAction(_prev: FormState): Promise<FormState> {
  const u = await actor();
  try {
    await account.revokeOtherSessions(u, await requestMeta());
  } catch (e) {
    return toFormState(e);
  }
  revalidatePath("/settings/security");
  return { message: "All other devices were signed out." };
}

export async function signOutAction() {
  await account.signOut(await getSession(), await requestMeta());
  redirect("/login");
}
