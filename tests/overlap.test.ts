import { describe, expect, it } from "vitest";
import { overlapMinutes, overlaps } from "@/lib/booking/overlap";

const at = (hhmm: string) => new Date(`2026-12-03T${hhmm}:00+06:00`);
const iv = (s: string, e: string) => ({ start: at(s), end: at(e) });

describe("overlaps (half-open intervals)", () => {
  it("detects a partial overlap", () => {
    expect(overlaps(iv("14:00", "16:00"), iv("15:00", "17:00"))).toBe(true);
  });
  it("treats back-to-back bookings as not overlapping", () => {
    expect(overlaps(iv("10:00", "11:00"), iv("11:00", "12:00"))).toBe(false);
    expect(overlaps(iv("11:00", "12:00"), iv("10:00", "11:00"))).toBe(false);
  });
  it("detects containment both ways", () => {
    expect(overlaps(iv("10:00", "14:00"), iv("11:00", "12:00"))).toBe(true);
    expect(overlaps(iv("11:00", "12:00"), iv("10:00", "14:00"))).toBe(true);
  });
  it("detects identical intervals", () => {
    expect(overlaps(iv("09:00", "10:00"), iv("09:00", "10:00"))).toBe(true);
  });
  it("returns false for disjoint intervals", () => {
    expect(overlaps(iv("08:00", "09:00"), iv("13:00", "14:00"))).toBe(false);
  });
});

describe("overlapMinutes", () => {
  it("counts the shared minutes", () => {
    expect(overlapMinutes(iv("15:00", "17:00"), iv("16:00", "18:00"))).toBe(60);
    expect(overlapMinutes(iv("10:00", "14:00"), iv("11:15", "12:00"))).toBe(45);
  });
  it("is 0 for back-to-back and disjoint", () => {
    expect(overlapMinutes(iv("10:00", "11:00"), iv("11:00", "12:00"))).toBe(0);
    expect(overlapMinutes(iv("08:00", "09:00"), iv("13:00", "14:00"))).toBe(0);
  });
});
