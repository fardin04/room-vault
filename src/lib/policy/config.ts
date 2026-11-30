// Booking policy defaults (LOGIC.md §4.1). Overridable by the super admin via system_settings (Phase 4).
import type { Role } from "@/lib/rbac/permissions";

export type RoomType = "classroom" | "lab" | "seminar_room";

export type Policy = {
  stepMinutes: number;
  minDurationMin: number;
  maxDurationMin: number;
  horizonDays: number;
  /** First tier whose maxDurationMin >= duration wins. */
  leadTimes: { maxDurationMin: number; minLeadMin: number }[];
  rescheduleCutoffs: { maxDurationMin: number; cutoffMin: number }[];
  revokeCutoffMin: number;
  /** Infinity = no limit. Stored as null in system_settings because JSON has no Infinity. */
  quotas: Record<Role, number>;
  roleRoomTypes: Record<Role, readonly RoomType[]>;
  /** Max weeks for a recurring series; 0 = not allowed. */
  recurringWeeks: Record<Role, number>;
};

const ALL_TYPES: readonly RoomType[] = ["classroom", "lab", "seminar_room"];

export const DEFAULT_POLICY: Policy = {
  stepMinutes: 15,
  minDurationMin: 30,
  maxDurationMin: 12 * 60,
  horizonDays: 60,
  leadTimes: [
    { maxDurationMin: 60, minLeadMin: 4 * 60 },
    { maxDurationMin: 4 * 60, minLeadMin: 72 * 60 },
    { maxDurationMin: 12 * 60, minLeadMin: 7 * 24 * 60 },
  ],
  rescheduleCutoffs: [
    { maxDurationMin: 60, cutoffMin: 60 },
    { maxDurationMin: 4 * 60, cutoffMin: 3 * 60 },
    { maxDurationMin: Infinity, cutoffMin: 6 * 60 },
  ],
  revokeCutoffMin: 60,
  quotas: { student: 3, club_rep: 6, teacher: 10, admin: Infinity, super_admin: Infinity },
  roleRoomTypes: {
    student: ["classroom", "lab"],
    club_rep: ALL_TYPES,
    teacher: ALL_TYPES,
    admin: ALL_TYPES,
    super_admin: ALL_TYPES,
  },
  recurringWeeks: { student: 0, club_rep: 8, teacher: 12, admin: 12, super_admin: 12 },
};
