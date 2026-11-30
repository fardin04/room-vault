import { describe, expect, it } from "vitest";
import { can, ROLES } from "@/lib/rbac/permissions";
import { rolesForEmail } from "@/lib/validation/auth";

const active = (role: (typeof ROLES)[number]) => ({ role, status: "active" });

describe("permissions (deny by default)", () => {
  it("lets every active role read rooms and book", () => {
    for (const r of ROLES) {
      expect(can(active(r), "room.read")).toBe(true);
      expect(can(active(r), "booking.create")).toBe(true);
    }
  });
  it("keeps approvals to staff and system powers to the super admin", () => {
    expect(can(active("teacher"), "booking.approve")).toBe(false);
    expect(can(active("admin"), "booking.approve")).toBe(true);
    expect(can(active("admin"), "user.manage")).toBe(false);
    expect(can(active("super_admin"), "racelab.run")).toBe(true);
  });
  it("denies suspended users, missing users and unknown permissions", () => {
    expect(can({ role: "super_admin", status: "suspended" }, "room.read")).toBe(false);
    expect(can(null, "room.read")).toBe(false);
    expect(can(active("super_admin"), "nope" as never)).toBe(false);
  });
});

describe("self-registration allow-list", () => {
  it("maps PU domains to their roles and rejects everything else", () => {
    expect(rolesForEmail("a@student.presidency.edu.bd")).toEqual(["student", "club_rep"]);
    expect(rolesForEmail("A@PU.EDU.BD")).toEqual(["teacher"]);
    expect(rolesForEmail("a@gmail.com")).toEqual([]);
    expect(rolesForEmail("a@pu.edu.bd.evil.com")).toEqual([]);
  });
});
