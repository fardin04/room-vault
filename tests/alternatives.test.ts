import { describe, expect, it } from "vitest";
import { freeGaps, mergeBusy, sameRoomSlots } from "@/lib/booking/alternatives";

const T = (hhmm: string) => new Date(`2026-12-03T${hhmm}:00+06:00`);
const S = (a: string, b: string) => ({ start: T(a), end: T(b) });
const fmt = (s: { start: Date; end: Date }) =>
  `${s.start.toISOString().slice(11, 16)}-${s.end.toISOString().slice(11, 16)}`; // UTC, Dhaka = UTC+6

describe("mergeBusy / freeGaps", () => {
  it("merges overlapping and touching blocks", () => {
    expect(mergeBusy([S("10:00", "11:00"), S("10:30", "12:00"), S("12:00", "13:00")]).map(fmt)).toEqual(["04:00-07:00"]);
  });
  it("finds the gaps between busy blocks inside opening hours", () => {
    const gaps = freeGaps(T("07:00"), T("22:00"), [S("09:00", "11:00"), S("15:00", "17:00")]);
    expect(gaps.map(fmt)).toEqual(["01:00-03:00", "05:00-09:00", "11:00-16:00"]);
  });
  it("returns the whole day when nothing is booked", () => {
    expect(freeGaps(T("07:00"), T("22:00"), []).map(fmt)).toEqual(["01:00-16:00"]);
  });
});

describe("sameRoomSlots", () => {
  const base = { open: T("07:00"), close: T("22:00"), stepMinutes: 15 };
  it("offers the nearest free slots of the same length, closest first", () => {
    const slots = sameRoomSlots({
      ...base,
      busy: [S("13:00", "16:00")],
      requested: S("14:00", "16:00"),
      earliest: T("07:00"),
    });
    expect(slots.map(fmt)).toEqual(["10:00-12:00", "05:00-07:00"]); // 16:00–18:00 and 11:00–13:00 Dhaka
  });
  it("respects the earliest allowed start (lead time)", () => {
    const slots = sameRoomSlots({ ...base, busy: [S("14:00", "15:00")], requested: S("14:00", "15:00"), earliest: T("15:30") });
    expect(slots.every((s) => s.start >= T("15:30"))).toBe(true);
    expect(fmt(slots[0])).toBe("09:30-10:30");
  });
  it("skips gaps that are too short", () => {
    const slots = sameRoomSlots({
      ...base,
      busy: [S("07:00", "10:00"), S("10:30", "22:00")],
      requested: S("10:00", "11:00"),
      earliest: T("07:00"),
    });
    expect(slots).toEqual([]);
  });
});
