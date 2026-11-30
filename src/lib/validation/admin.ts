import { z } from "zod";
import { ROOM_FEATURES, ROOM_TYPES } from "./booking";

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:00)?$/, "Use HH:MM");
const trimmed = (min: number, max: number, msg?: string) => z.string().trim().min(min, msg ?? `At least ${min} characters`).max(max);

export const roomSchema = z
  .object({
    code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{2,16}$/, "2–16 letters, digits or dashes"),
    name: trimmed(2, 80),
    type: z.enum(ROOM_TYPES),
    building: trimmed(1, 40),
    floor: z.coerce.number().int().min(-5).max(100).nullable().optional(),
    capacity: z.coerce.number().int().min(1, "At least 1").max(1000),
    features: z.array(z.enum(ROOM_FEATURES)).default([]),
    pcCount: z.coerce.number().int().min(0).max(500).nullable().optional(),
    openTime: hhmm,
    closeTime: hhmm,
    description: z.string().trim().max(500).optional().transform((v) => v || null),
    isActive: z.boolean().default(true),
  })
  .refine((v) => v.closeTime.slice(0, 5) > v.openTime.slice(0, 5), { path: ["closeTime"], message: "Must be after opening time" });
export type RoomInput = z.infer<typeof roomSchema>;

export const clubSchema = z.object({ name: trimmed(3, 80), shortName: trimmed(2, 30), isActive: z.boolean().default(true) });

export const createAdminSchema = z.object({
  name: trimmed(2, 100),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Enter a valid email"))
    .refine((e) => e.endsWith("@pu.edu.bd"), "Staff use an @pu.edu.bd address"),
  department: trimmed(2, 60),
});

export const userUpdateSchema = z.object({
  role: z.enum(["student", "club_rep", "teacher", "admin", "super_admin"]).optional(),
  status: z.enum(["active", "suspended"]).optional(),
});

export const decisionSchema = z.object({ version: z.coerce.number().int().min(1), note: z.string().trim().max(500).optional() });
export const rejectSchema = z.object({ version: z.coerce.number().int().min(1), reason: z.string().trim().min(10, "Write at least 10 characters").max(500) });
export const revokeSchema = z.object({ reason: z.string().trim().min(10, "Write at least 10 characters").max(500), emergencyConfirmCode: z.string().trim().max(20).optional() });

const minutes = z.coerce.number().int().min(0).max(60 * 24 * 60);
const quota = z.union([z.literal(null), z.coerce.number().int().min(0).max(1000)]);

/** Super-admin policy editor (stored in system_settings; null = no limit). */
export const policySchema = z.object({
  leadShortMin: minutes,
  leadMediumMin: minutes,
  leadLongMin: minutes,
  horizonDays: z.coerce.number().int().min(1).max(365),
  quotaStudent: quota,
  quotaClubRep: quota,
  quotaTeacher: quota,
  revokeCutoffMin: z.coerce.number().int().min(0).max(24 * 60),
});

export const auditFilterSchema = z.object({
  actor: z.string().trim().max(100).optional().catch(undefined),
  action: z.string().trim().max(60).optional().catch(undefined),
  cursor: z.coerce.number().int().min(1).optional().catch(undefined),
});
