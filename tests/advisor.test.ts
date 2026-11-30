import { describe, expect, it } from "vitest";
import { presenceAtHour, presenceFor, rankSlots, weekdayOf } from "@/lib/booking/advisor";
import { dhakaToUtc } from "@/lib/time";

// 2026-12-04 is a Friday, 2026-12-06 a Sunday, 2026-12-08 a Tuesday.
describe("campus presence (sample data)", () => {
  it("knows the Dhaka weekday", () => {
    expect(weekdayOf("2026-12-04")).toBe(5);
    expect(weekdayOf("2026-12-06")).toBe(0);
  });
  it("Friday is far quieter than a Sunday morning", () => {
    expect(presenceAtHour(5, 10)).toBeLessThan(10);
    expect(presenceAtHour(0, 10)).toBeGreaterThan(80);
  });
  it("averages by minute across hours", () => {
    const s = dhakaToUtc("2026-12-06", 10 * 60 + 30);
    expect(presenceFor(s, dhakaToUtc("2026-12-06", 11 * 60 + 30))).toBe(91); // half 90, half 92
  });
});

describe("rankSlots", () => {
  const day = (dateKey: string, busy: [number, number][] = []) => ({
    dateKey,
    openMin: 7 * 60,
    closeMin: 22 * 60,
    busy: busy.map(([a, b]) => ({ start: dhakaToUtc(dateKey, a), end: dhakaToUtc(dateKey, b) })),
  });
  const exclude = { start: dhakaToUtc("2026-12-04", 18 * 60), end: dhakaToUtc("2026-12-04", 20 * 60) };

  it("prefers busy campus days, skips taken times and stays after `earliest`", () => {
    const r = rankSlots({
      days: [day("2026-12-04"), day("2026-12-06", [[10 * 60, 12 * 60]]), day("2026-12-08")],
      durationMin: 120,
      earliest: dhakaToUtc("2026-12-04", 0),
      exclude,
    });
    expect(r).toHaveLength(3);
    expect(r[0].start.toISOString()).toBe(dhakaToUtc("2026-12-08", 10 * 60).toISOString()); // free Tuesday 10–12
    const sunday = r.find((x) => x.start.toISOString().startsWith("2026-12-06") || x.start.toISOString().startsWith("2026-12-05"))!;
    expect(sunday.start.getTime() >= dhakaToUtc("2026-12-06", 12 * 60).getTime() || sunday.end.getTime() <= dhakaToUtc("2026-12-06", 10 * 60).getTime()).toBe(true);
    expect(r[2].start.toISOString()).toMatch(/^2026-12-0[34]/); // Friday last
  });

  it("returns nothing when no whole slot fits", () => {
    expect(rankSlots({ days: [day("2026-12-06", [[7 * 60, 22 * 60]])], durationMin: 60, earliest: new Date(0), exclude })).toEqual([]);
  });
});
