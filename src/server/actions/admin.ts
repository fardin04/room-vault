"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { clubSchema, createAdminSchema, decisionSchema, policySchema, rejectSchema, revokeSchema, roomSchema, userUpdateSchema } from "@/lib/validation/admin";
import { createBookingSchema, rescheduleSchema } from "@/lib/validation/booking";
import { getSession } from "@/server/auth/session";
import { ConflictError, NotFoundError, PolicyError } from "@/server/errors";
import { requestMeta } from "@/server/security/request";
import * as adminBookings from "@/server/services/admin-booking.service";
import * as system from "@/server/services/admin-system.service";
import * as users from "@/server/services/user-admin.service";
import * as auditSec from "@/server/services/audit-security.service";
import * as race from "@/server/services/racelab.service";
import { parseForm, str, toFormState, withValues, type FormState } from "./form-state";

export type AdminState = FormState & { violations?: { code: string; message: string }[]; conflict?: unknown; data?: unknown };

async function staff() {
  const u = await getSession();
  if (!u) throw new NotFoundError();
  return u;
}
const uuid = (fd: FormData, k: string) => {
  const r = z.uuid().safeParse(str(fd, k));
  if (!r.success) throw new NotFoundError();
  return r.data;
};
function errorState(e: unknown): AdminState {
  if (e instanceof PolicyError) return { violations: e.violations, error: e.violations[0]?.message };
  if (e instanceof ConflictError) return { conflict: e.details, error: e.message };
  return toFormState(e);
}
async function run(fn: () => Promise<AdminState | void>, paths: string[] = []): Promise<AdminState> {
  try {
    const r = await fn();
    paths.forEach((p) => revalidatePath(p));
    return r ?? { message: "Saved." };
  } catch (e) {
    return errorState(e);
  }
}

// ---- Requests ----

export async function approveAction(_: AdminState, fd: FormData): Promise<AdminState> {
  return run(async () => {
    const u = await staff();
    const p = decisionSchema.safeParse({ version: str(fd, "version"), note: str(fd, "note") || undefined });
    if (!p.success) return { error: "Reload the page and try again." };
    await adminBookings.decide(u, uuid(fd, "bookingId"), p.data.version, "approved", p.data.note, await requestMeta());
    return { message: "Approved. The requester has been notified." };
  }, ["/admin", "/admin/requests"]);
}

export async function rejectAction(_: AdminState, fd: FormData): Promise<AdminState> {
  return run(async () => {
    const u = await staff();
    const p = parseForm(rejectSchema, { version: str(fd, "version"), reason: str(fd, "reason") });
    if (!p.ok) return p.state;
    await adminBookings.decide(u, uuid(fd, "bookingId"), p.value.version, "rejected", p.value.reason, await requestMeta());
    return { message: "Rejected. The requester got the reason and alternatives." };
  }, ["/admin", "/admin/requests"]);
}

export async function seriesDecisionAction(_: AdminState, fd: FormData): Promise<AdminState> {
  return run(async () => {
    const u = await staff();
    const decision = str(fd, "decision") === "rejected" ? "rejected" : "approved";
    const n = await adminBookings.decideSeries(u, uuid(fd, "seriesId"), decision, str(fd, "reason"), await requestMeta());
    return { message: `${n} week${n === 1 ? "" : "s"} ${decision}.` };
  }, ["/admin", "/admin/requests"]);
}

export async function revokeAction(_: AdminState, fd: FormData): Promise<AdminState> {
  return run(async () => {
    const u = await staff();
    const p = parseForm(revokeSchema, { reason: str(fd, "reason"), emergencyConfirmCode: str(fd, "emergencyConfirmCode") || undefined });
    if (!p.ok) return p.state;
    const r = await adminBookings.revoke(u, uuid(fd, "bookingId"), p.value.reason, p.value.emergencyConfirmCode, await requestMeta());
    return { message: r.emergency ? "Emergency revoke done. The requester got an urgent email." : "Revoked. The requester has been notified." };
  }, ["/admin", "/admin/requests", "/admin/bookings"]);
}

export async function adminRescheduleAction(_: AdminState, fd: FormData): Promise<AdminState> {
  return run(async () => {
    const u = await staff();
    const p = parseForm(rescheduleSchema, { start: str(fd, "start"), end: str(fd, "end"), roomId: str(fd, "roomId") || undefined });
    if (!p.ok) return p.state;
    await adminBookings.rescheduleByAdmin(u, uuid(fd, "bookingId"), p.value, str(fd, "reason") ?? "", await requestMeta());
    return { message: "Moved. The requester has been notified." };
  }, ["/admin", "/admin/requests", "/admin/bookings"]);
}

export async function directBookingAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const keep = ["roomId", "title", "purpose", "description", "attendees"];
  const u = await staff().catch(() => null);
  if (!u) return toFormState(new NotFoundError());
  const p = parseForm(createBookingSchema, {
    roomId: str(fd, "roomId"),
    start: str(fd, "start"),
    end: str(fd, "end"),
    attendees: str(fd, "attendees"),
    title: str(fd, "title"),
    purpose: str(fd, "purpose"),
    description: str(fd, "description"),
  });
  if (!p.ok) return withValues(p.state, fd, keep);
  let id: string;
  try {
    id = (await adminBookings.createDirect(u, p.value, await requestMeta())).id;
  } catch (e) {
    return withValues(errorState(e), fd, keep);
  }
  revalidatePath("/admin/bookings");
  redirect(`/admin/requests/${id}`);
}

// ---- Rooms, clubs, club verification ----

export async function saveRoomAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const keep = ["code", "name", "type", "building", "floor", "capacity", "pcCount", "openTime", "closeTime", "description"];
  const u = await staff().catch(() => null);
  if (!u) return toFormState(new NotFoundError());
  const p = parseForm(roomSchema, {
    code: str(fd, "code"),
    name: str(fd, "name"),
    type: str(fd, "type"),
    building: str(fd, "building"),
    floor: str(fd, "floor") || null,
    capacity: str(fd, "capacity"),
    features: fd.getAll("features").map(String),
    pcCount: str(fd, "pcCount") || null,
    openTime: str(fd, "openTime"),
    closeTime: str(fd, "closeTime"),
    description: str(fd, "description"),
    isActive: fd.get("isActive") === "on",
  });
  if (!p.ok) return withValues(p.state, fd, keep);
  const id = str(fd, "roomId");
  try {
    await system.saveRoom(u, id ? z.uuid().parse(id) : null, p.value, await requestMeta());
  } catch (e) {
    return withValues(errorState(e), fd, keep);
  }
  revalidatePath("/admin/rooms");
  redirect("/admin/rooms?saved=1");
}

export async function clubVerifyAction(_: AdminState, fd: FormData): Promise<AdminState> {
  return run(async () => {
    const u = await staff();
    const verified = str(fd, "verified") === "true";
    await system.setClubVerified(u, uuid(fd, "userId"), verified, await requestMeta());
    return { message: verified ? "Club role verified." : "Club verification removed." };
  }, ["/admin/requests", "/admin/users"]);
}

export async function saveClubAction(_: AdminState, fd: FormData): Promise<AdminState> {
  return run(async () => {
    const u = await staff();
    const p = parseForm(clubSchema, { name: str(fd, "name"), shortName: str(fd, "shortName"), isActive: fd.get("isActive") === "on" });
    if (!p.ok) return p.state;
    const id = str(fd, "clubId");
    await system.saveClub(u, id ? z.uuid().parse(id) : null, p.value, await requestMeta());
    return { message: id ? "Club updated." : "Club added." };
  }, ["/admin/clubs"]);
}

// ---- Users (super admin) ----

export async function createAdminAction(_: AdminState, fd: FormData): Promise<AdminState> {
  return run(async () => {
    const u = await staff();
    const p = parseForm(createAdminSchema, { name: str(fd, "name"), email: str(fd, "email"), department: str(fd, "department") });
    if (!p.ok) return withValues(p.state, fd, ["name", "email", "department"]);
    const r = await users.createAdmin(u, p.value, await requestMeta());
    return {
      message: r.tempPassword ? "Admin created. Email is not configured, so give them this temporary password privately:" : "Admin created. A temporary password was emailed to them.",
      data: { id: r.id, tempPassword: r.tempPassword },
    };
  }, ["/admin/users"]);
}

export async function updateUserAction(_: AdminState, fd: FormData): Promise<AdminState> {
  return run(async () => {
    const u = await staff();
    const p = userUpdateSchema.safeParse({ role: str(fd, "role") || undefined, status: str(fd, "status") || undefined });
    if (!p.success) return { error: "Choose a valid role or status." };
    await users.updateUser(u, uuid(fd, "userId"), p.data, await requestMeta());
    return { message: "Saved. The user was signed out everywhere so the change applies now." };
  }, ["/admin/users"]);
}

export async function resetTwoFactorAction(_: AdminState, fd: FormData): Promise<AdminState> {
  return run(async () => {
    await users.resetTwoFactor(await staff(), uuid(fd, "userId"), await requestMeta());
    return { message: "Two-step sign-in reset. They set it up again at next sign-in." };
  }, ["/admin/users"]);
}

export async function unlockUserAction(_: AdminState, fd: FormData): Promise<AdminState> {
  return run(async () => {
    await users.unlockUser(await staff(), uuid(fd, "userId"), await requestMeta());
    return { message: "Account unlocked." };
  }, ["/admin/users"]);
}

export async function savePolicyAction(_: AdminState, fd: FormData): Promise<AdminState> {
  return run(async () => {
    const u = await staff();
    const q = (k: string) => (str(fd, k) === "" ? null : str(fd, k));
    const p = parseForm(policySchema, {
      leadShortMin: Number(str(fd, "leadShortH")) * 60,
      leadMediumMin: Number(str(fd, "leadMediumH")) * 60,
      leadLongMin: Number(str(fd, "leadLongD")) * 24 * 60,
      horizonDays: str(fd, "horizonDays"),
      quotaStudent: q("quotaStudent"),
      quotaClubRep: q("quotaClubRep"),
      quotaTeacher: q("quotaTeacher"),
      revokeCutoffMin: str(fd, "revokeCutoffMin"),
    });
    if (!p.ok) return p.state;
    await system.savePolicy(u, p.value, await requestMeta());
    return { message: "Policy saved. New rules apply to new requests now." };
  }, ["/admin/settings"]);
}

export async function resetPolicyAction(): Promise<AdminState> {
  return run(async () => {
    await system.resetPolicy(await staff(), await requestMeta());
    return { message: "Policy reset to the defaults." };
  }, ["/admin/settings"]);
}

export async function verifyAuditAction(): Promise<AdminState> {
  return run(async () => ({ data: await auditSec.verifyAudit(await staff(), await requestMeta()) }));
}

export async function raceRunAction(): Promise<AdminState> {
  return run(async () => ({ data: await race.runRaceLab(await staff(), await requestMeta()) }), ["/admin/race-lab"]);
}

export async function raceResetAction(): Promise<AdminState> {
  return run(async () => {
    const n = await race.resetRaceLab(await staff(), await requestMeta());
    return { message: `Demo room cleared (${n} booking${n === 1 ? "" : "s"} removed).` };
  }, ["/admin/race-lab"]);
}
