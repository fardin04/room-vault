import "server-only";
import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/server/db/client";
import { clubs, rooms, systemSettings, user } from "@/server/db/schema";
import type { SessionUser } from "@/server/auth/session";
import { assertCan } from "@/server/auth/authorize";
import { audit, auditStandalone } from "@/server/audit/audit";
import { NotFoundError, ValidationError } from "@/server/errors";
import { notify } from "@/server/notify/notify";
import { DEFAULT_POLICY } from "@/lib/policy/config";
import type { RoomInput } from "@/lib/validation/admin";
import { getPolicy } from "./settings.service";

type Meta = { ip: string };
const actorOf = (u: SessionUser) => ({ id: u.id, role: u.role });
const isUnique = (e: unknown) => (e as { code?: string; cause?: { code?: string } })?.code === "23505" || (e as { cause?: { code?: string } })?.cause?.code === "23505";

// ---- Rooms (deactivate, never delete) ----

export async function listAllRooms(actor: SessionUser) {
  assertCan(actor, "room.manage");
  return db.select().from(rooms).orderBy(asc(rooms.isDemo), asc(rooms.code));
}

export async function getRoomForEdit(actor: SessionUser, id: string) {
  assertCan(actor, "room.manage");
  const [r] = await db.select().from(rooms).where(eq(rooms.id, id)).limit(1);
  if (!r || r.isDemo) throw new NotFoundError();
  return r;
}

export async function saveRoom(actor: SessionUser, id: string | null, input: RoomInput, meta: Meta) {
  assertCan(actor, "room.manage");
  const values = { ...input, floor: input.floor ?? null, pcCount: input.pcCount ?? null };
  try {
    return await db.transaction(async (tx) => {
      if (id) {
        const [before] = await tx.select().from(rooms).where(eq(rooms.id, id)).limit(1);
        if (!before || before.isDemo) throw new NotFoundError();
        const [r] = await tx.update(rooms).set(values).where(eq(rooms.id, id)).returning();
        await audit(tx, actorOf(actor), input.isActive === before.isActive ? "room.update" : input.isActive ? "room.activate" : "room.deactivate", {
          targetType: "room",
          targetId: id,
          data: { before: { code: before.code, capacity: before.capacity, isActive: before.isActive }, after: { code: r.code, capacity: r.capacity, isActive: r.isActive } },
          ip: meta.ip,
        });
        return r;
      }
      const [r] = await tx.insert(rooms).values(values).returning();
      await audit(tx, actorOf(actor), "room.create", { targetType: "room", targetId: r.id, data: { code: r.code }, ip: meta.ip });
      return r;
    });
  } catch (e) {
    if (isUnique(e)) throw new ValidationError({ code: ["Another room already uses this code"] }, "Another room already uses this code.");
    throw e;
  }
}

// ---- Club verification (admin) and clubs list (super admin) ----

export async function setClubVerified(actor: SessionUser, userId: string, verified: boolean, meta: Meta) {
  assertCan(actor, "club.verify");
  const [u] = await db.select({ id: user.id, email: user.email, role: user.role, clubId: user.clubId, clubVerified: user.clubVerified }).from(user).where(eq(user.id, userId)).limit(1);
  if (!u || u.role !== "club_rep") throw new NotFoundError();
  await db.transaction(async (tx) => {
    await tx.update(user).set({ clubVerified: verified }).where(eq(user.id, userId));
    await audit(tx, actorOf(actor), verified ? "user.club_verify" : "user.club_unverify", { targetType: "user", targetId: userId, ip: meta.ip });
  });
  if (verified && !u.clubVerified) {
    const [club] = u.clubId ? await db.select({ name: clubs.name }).from(clubs).where(eq(clubs.id, u.clubId)).limit(1) : [];
    await notify.clubVerified(u.id, u.email, club?.name ?? "your club");
  }
}

export async function listClubs(actor: SessionUser) {
  assertCan(actor, "user.manage");
  return db
    .select({ id: clubs.id, name: clubs.name, shortName: clubs.shortName, isActive: clubs.isActive, members: sql<number>`(select count(*)::int from "user" u where u.club_id = ${clubs.id})` })
    .from(clubs)
    .orderBy(asc(clubs.name));
}

export async function saveClub(actor: SessionUser, id: string | null, input: { name: string; shortName: string; isActive: boolean }, meta: Meta) {
  assertCan(actor, "user.manage");
  try {
    await db.transaction(async (tx) => {
      const [c] = id ? await tx.update(clubs).set(input).where(eq(clubs.id, id)).returning() : await tx.insert(clubs).values(input).returning();
      if (!c) throw new NotFoundError();
      await audit(tx, actorOf(actor), id ? "club.update" : "club.create", { targetType: "club", targetId: c.id, data: input, ip: meta.ip });
    });
  } catch (e) {
    if (isUnique(e)) throw new ValidationError({ name: ["A club with this name exists"] }, "A club with this name exists.");
    throw e;
  }
}

// ---- Booking policy (super admin) ----

export async function getPolicyForEdit(actor: SessionUser) {
  assertCan(actor, "settings.manage");
  return { current: await getPolicy(), defaults: DEFAULT_POLICY };
}

const finite = (n: number | null) => (n === null || !Number.isFinite(n) ? null : n);

/** Saves the editable parts of the policy. Lead times must grow with duration; every change is audited. */
export async function savePolicy(
  actor: SessionUser,
  p: { leadShortMin: number; leadMediumMin: number; leadLongMin: number; horizonDays: number; quotaStudent: number | null; quotaClubRep: number | null; quotaTeacher: number | null; revokeCutoffMin: number },
  meta: Meta,
) {
  assertCan(actor, "settings.manage");
  if (!(p.leadShortMin <= p.leadMediumMin && p.leadMediumMin <= p.leadLongMin)) {
    throw new ValidationError({ leadMediumMin: ["Longer bookings cannot need less notice than shorter ones"] }, "Longer bookings cannot need less notice than shorter ones.");
  }
  const before = await getPolicy();
  const values: Record<string, unknown> = {
    "policy.leadTimes": [
      { maxDurationMin: 60, minLeadMin: p.leadShortMin },
      { maxDurationMin: 240, minLeadMin: p.leadMediumMin },
      { maxDurationMin: 720, minLeadMin: p.leadLongMin },
    ],
    "policy.horizonDays": p.horizonDays,
    "policy.quotas": { student: p.quotaStudent, club_rep: p.quotaClubRep, teacher: p.quotaTeacher, admin: null, super_admin: null },
    "policy.revokeCutoffMinutes": p.revokeCutoffMin,
  };
  await db.transaction(async (tx) => {
    for (const [key, value] of Object.entries(values)) {
      await tx.insert(systemSettings).values({ key, value, updatedBy: actor.id }).onConflictDoUpdate({ target: systemSettings.key, set: { value, updatedBy: actor.id, updatedAt: new Date() } });
    }
    await audit(tx, actorOf(actor), "settings.update", {
      targetType: "settings",
      targetId: "policy",
      data: {
        before: { leadTimes: before.leadTimes.map((t) => t.minLeadMin), horizonDays: before.horizonDays, quotas: { student: finite(before.quotas.student), club_rep: finite(before.quotas.club_rep), teacher: finite(before.quotas.teacher) }, revokeCutoffMin: before.revokeCutoffMin },
        after: p,
      },
      ip: meta.ip,
    });
  });
}

export async function resetPolicy(actor: SessionUser, meta: Meta) {
  assertCan(actor, "settings.manage");
  await db.delete(systemSettings).where(sql`${systemSettings.key} like 'policy.%'`);
  await auditStandalone(actorOf(actor), "settings.reset", { targetType: "settings", targetId: "policy", ip: meta.ip });
}
