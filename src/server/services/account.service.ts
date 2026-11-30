import "server-only";
import QRCode from "qrcode";
import { auth } from "@/server/auth/auth";
import type { SessionUser } from "@/server/auth/session";
import { decryptField, piiAad } from "@/server/crypto/field-encryption";
import { userRepo } from "@/server/db/repos/user.repo";
import { auditStandalone } from "@/server/audit/audit";
import { NotFoundError, ValidationError } from "@/server/errors";
import { kv } from "@/server/security/store";
import { isStaffRole } from "@/lib/rbac/permissions";
import { rejectBreached } from "./auth.service";

type Meta = { ip: string; userAgent: string; headers: Headers };
const fail = (field: string, message: string): never => {
  throw new ValidationError({ [field]: [message] }, message);
};
const actorOf = (u: SessionUser) => ({ id: u.id, role: u.role });

/** Step 1 of authenticator setup: confirm the password, get the QR code and the 10 backup codes (shown once). */
export async function startTwoFactorSetup(actor: SessionUser, password: string, meta: Meta) {
  let res: { totpURI: string; backupCodes: string[] };
  try {
    const r = await auth.api.enableTwoFactor({ body: { password, method: "totp" }, headers: meta.headers });
    if (!("totpURI" in r)) throw new Error("TOTP setup not returned");
    res = r;
  } catch {
    return fail("password", "That password is not correct.");
  }
  const qr = await QRCode.toDataURL(res.totpURI, { margin: 1, width: 192 });
  // The secret is shown as text too, for apps that cannot scan.
  const secret = new URL(res.totpURI).searchParams.get("secret") ?? "";
  await auditStandalone(actorOf(actor), "user.2fa_setup_started", { targetType: "user", targetId: actor.id, ip: meta.ip });
  return { qr, secret, backupCodes: res.backupCodes };
}

/** Step 2: the first valid code turns 2FA on. */
export async function confirmTwoFactorSetup(actor: SessionUser, code: string, meta: Meta) {
  try {
    await auth.api.verifyTOTP({ body: { code }, headers: meta.headers });
  } catch {
    fail("code", "That code is not valid. Check the time on your phone and try again.");
  }
  await auditStandalone(actorOf(actor), "user.2fa_enabled", { targetType: "user", targetId: actor.id, ip: meta.ip, userAgent: meta.userAgent });
}

export async function disableTwoFactor(actor: SessionUser, password: string, meta: Meta) {
  if (isStaffRole(actor.role)) throw new NotFoundError(); // mandatory for staff
  try {
    await auth.api.disableTwoFactor({ body: { password }, headers: meta.headers });
  } catch {
    fail("password", "That password is not correct.");
  }
  await auditStandalone(actorOf(actor), "user.2fa_disabled", { targetType: "user", targetId: actor.id, ip: meta.ip, userAgent: meta.userAgent });
}

/** Changing the password signs out every other device (SECURITY.md S9). */
export async function changePassword(actor: SessionUser, currentPassword: string, newPassword: string, meta: Meta) {
  if (currentPassword === newPassword) fail("password", "Choose a password different from the current one.");
  await rejectBreached(newPassword);
  try {
    await auth.api.changePassword({ body: { currentPassword, newPassword, revokeOtherSessions: true }, headers: meta.headers });
  } catch {
    fail("currentPassword", "That password is not correct.");
  }
  if (actor.mustChangePassword) await userRepo.update(actor.id, { mustChangePassword: false });
  await auditStandalone(actorOf(actor), "user.password_change", { targetType: "user", targetId: actor.id, ip: meta.ip, userAgent: meta.userAgent });
}

export async function listSessions(actor: SessionUser) {
  const rows = await userRepo.listSessions(actor.id);
  return rows.map((s) => ({ ...s, current: s.id === actor.sessionId }));
}

export async function revokeSession(actor: SessionUser, sessionId: string, meta: Meta) {
  if (sessionId === actor.sessionId) fail("form", "Use Sign out to end this session.");
  await userRepo.deleteSession(actor.id, sessionId);
  await auditStandalone(actorOf(actor), "user.session_revoke", { targetType: "session", targetId: sessionId, ip: meta.ip });
}

export async function revokeOtherSessions(actor: SessionUser, meta: Meta) {
  await userRepo.deleteOtherSessions(actor.id, actor.sessionId);
  await auditStandalone(actorOf(actor), "user.session_revoke_others", { targetType: "user", targetId: actor.id, ip: meta.ip });
}

export async function signOut(actor: SessionUser | null, meta: Meta) {
  await auth.api.signOut({ headers: meta.headers }).catch(() => undefined);
  if (actor) {
    await kv.del(`staff:last:${actor.sessionId}`);
    await auditStandalone(actorOf(actor), "auth.logout", { targetType: "user", targetId: actor.id, ip: meta.ip });
  }
}

/** The user's own profile, PII decrypted for them only. */
export async function getOwnProfile(actor: SessionUser) {
  const u = await userRepo.findById(actor.id);
  if (!u) throw new NotFoundError();
  const club = u.clubId ? await userRepo.activeClub(u.clubId) : null;
  const safeDecrypt = (v: string | null, col: "uni_id_enc" | "phone_enc") => {
    if (!v) return null;
    try {
      return decryptField(v, piiAad(col, u.id));
    } catch {
      return null; // tampered or wrong key: show nothing rather than garbage
    }
  };
  return {
    name: u.name,
    email: u.email,
    role: u.role,
    department: u.department,
    designation: u.designation,
    clubName: club?.name ?? null,
    clubPosition: u.clubPosition,
    clubVerified: u.clubVerified,
    isClubModerator: u.isClubModerator,
    universityId: safeDecrypt(u.uniIdEnc, "uni_id_enc"),
    phone: safeDecrypt(u.phoneEnc, "phone_enc"),
    twoFactorEnabled: u.twoFactorEnabled,
    createdAt: u.createdAt,
  };
}
