// Deny-by-default permission map (LOGIC.md §3). Pure: used by services and by UI to hide controls.
export const ROLES = ["student", "club_rep", "teacher", "admin", "super_admin"] as const;
export type Role = (typeof ROLES)[number];

const ALL: readonly Role[] = ROLES;
const STAFF: readonly Role[] = ["admin", "super_admin"];
const SUPER: readonly Role[] = ["super_admin"];

export const PERMISSIONS = {
  "room.read": ALL,
  "notification.read": ALL,
  "booking.create": ALL,
  "booking.approve": STAFF,
  "booking.revoke": STAFF,
  "room.manage": STAFF,
  "club.verify": STAFF,
  "analytics.read": STAFF,
  "user.manage": SUPER,
  "settings.manage": SUPER,
  "audit.read_all": SUPER,
  "security.read": SUPER,
  "racelab.run": SUPER,
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof PERMISSIONS;

export function can(user: { role: Role; status: string } | null | undefined, p: Permission): boolean {
  if (!user || user.status !== "active") return false;
  const allowed: readonly Role[] | undefined = PERMISSIONS[p];
  return Boolean(allowed?.includes(user.role));
}

export const isStaffRole = (role: Role) => role === "admin" || role === "super_admin";
