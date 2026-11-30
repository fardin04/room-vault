import { describe, expect, it } from "vitest";
import { DEFAULT_POLICY as P } from "@/lib/policy/config";
import { earliestValidStart, evaluatePolicy, rescheduleCutoffViolation, type PolicyContext } from "@/lib/policy/evaluate";

const T = (iso: string) => new Date(`${iso}+06:00`);
const NOW = T("2026-12-03T10:00:00");
const ROOM = { type: "classroom" as const, capacity: 40, openTime: "07:00:00", closeTime: "22:00:00" };

function ctx(start: string, end: string, over: Partial<PolicyContext> = {}): PolicyContext {
  return {
    input: { start: T(start), end: T(end), attendees: 20 },
    room: ROOM,
    actor: { role: "student", status: "active" },
    policy: P,
    now: NOW,
    activeCount: 0,
    ...over,
  };
}
const codes = (c: PolicyContext) => evaluatePolicy(c).map((v) => v.code);

describe("lead time by duration", () => {
  it("1 hour needs 4 hours: 14:00 ok, 13:45 too soon", () => {
    expect(codes(ctx("2026-12-03T14:00:00", "2026-12-03T15:00:00"))).toEqual([]);
    expect(codes(ctx("2026-12-03T13:45:00", "2026-12-03T14:45:00"))).toEqual(["LEAD_TIME"]);
  });
  it("1h15 moves to the 72-hour tier", () => {
    expect(codes(ctx("2026-12-05T10:00:00", "2026-12-05T11:15:00"))).toEqual(["LEAD_TIME"]);
    expect(codes(ctx("2026-12-06T10:00:00", "2026-12-06T11:15:00"))).toEqual([]);
  });
  it("4 hours is still 72h; 4h15 needs 7 days", () => {
    expect(codes(ctx("2026-12-06T10:00:00", "2026-12-06T14:00:00"))).toEqual([]);
    expect(codes(ctx("2026-12-06T10:00:00", "2026-12-06T14:15:00"))).toEqual(["LEAD_TIME"]);
    expect(codes(ctx("2026-12-10T10:00:00", "2026-12-10T14:15:00"))).toEqual([]);
  });
  it("12 hours is allowed a week ahead; 12h15 never", () => {
    expect(codes(ctx("2026-12-11T08:00:00", "2026-12-11T20:00:00"))).toEqual([]);
    expect(codes(ctx("2026-12-11T07:00:00", "2026-12-11T19:15:00"))).toContain("MAX_DURATION");
  });
  it("gives the earliest valid start with the violation, rounded to 15 minutes", () => {
    const v = evaluatePolicy(ctx("2026-12-03T11:00:00", "2026-12-03T12:00:00", { now: T("2026-12-03T10:07:00") }));
    expect(v[0].code).toBe("LEAD_TIME");
    expect(v[0].earliestAllowedStart).toBe(T("2026-12-03T14:15:00").toISOString());
  });
});

describe("duration, steps, hours, horizon", () => {
  it("enforces 30-minute minimum and 15-minute steps", () => {
    expect(codes(ctx("2026-12-03T15:00:00", "2026-12-03T15:15:00"))).toContain("MIN_DURATION");
    expect(codes(ctx("2026-12-03T15:10:00", "2026-12-03T16:10:00"))).toContain("VALIDATION");
  });
  it("must fit 07:00–22:00 on one day", () => {
    expect(codes(ctx("2026-12-06T21:00:00", "2026-12-06T22:00:00"))).toEqual([]);
    expect(codes(ctx("2026-12-06T21:30:00", "2026-12-06T22:30:00"))).toContain("OUTSIDE_HOURS");
    expect(codes(ctx("2026-12-06T06:30:00", "2026-12-06T07:30:00"))).toContain("OUTSIDE_HOURS");
  });
  it("rejects the past and more than 60 days ahead", () => {
    expect(codes(ctx("2026-12-03T09:00:00", "2026-12-03T10:00:00"))).toContain("IN_PAST");
    expect(codes(ctx("2027-02-01T10:00:00", "2027-02-01T11:00:00"))).toEqual([]);
    expect(codes(ctx("2027-02-02T11:00:00", "2027-02-02T12:00:00"))).toContain("HORIZON");
  });
});

describe("capacity, role room types, quotas", () => {
  it("blocks more attendees than seats", () => {
    const c = ctx("2026-12-03T15:00:00", "2026-12-03T16:00:00");
    c.input.attendees = 41;
    expect(codes(c)).toEqual(["CAPACITY"]);
  });
  it("students cannot book seminar rooms; teachers can", () => {
    const sr = { ...ROOM, type: "seminar_room" as const, capacity: 120 };
    expect(codes(ctx("2026-12-03T15:00:00", "2026-12-03T16:00:00", { room: sr }))).toEqual(["ROOM_TYPE_NOT_ALLOWED"]);
    expect(codes(ctx("2026-12-03T15:00:00", "2026-12-03T16:00:00", { room: sr, actor: { role: "teacher", status: "active" } }))).toEqual([]);
  });
  it("applies quotas per role", () => {
    expect(codes(ctx("2026-12-03T15:00:00", "2026-12-03T16:00:00", { activeCount: 2 }))).toEqual([]);
    expect(codes(ctx("2026-12-03T15:00:00", "2026-12-03T16:00:00", { activeCount: 3 }))).toEqual(["QUOTA_EXCEEDED"]);
    expect(codes(ctx("2026-12-03T15:00:00", "2026-12-03T16:00:00", { activeCount: 9, actor: { role: "teacher", status: "active" } }))).toEqual([]);
  });
  it("direct (admin) bookings skip lead time, quota and type, but not hours or capacity", () => {
    const admin = { role: "admin" as const, status: "active" };
    expect(codes(ctx("2026-12-03T11:00:00", "2026-12-03T12:00:00", { actor: admin, direct: true }))).toEqual([]);
    expect(codes(ctx("2026-12-03T21:30:00", "2026-12-03T22:30:00", { actor: admin, direct: true }))).toEqual(["OUTSIDE_HOURS"]);
  });
  it("suspended accounts cannot book", () => {
    expect(codes(ctx("2026-12-03T15:00:00", "2026-12-03T16:00:00", { actor: { role: "student", status: "suspended" } }))).toEqual(["ACCOUNT_SUSPENDED"]);
  });
});

describe("earliestValidStart", () => {
  it("rolls to the next opening when today's slot would run past closing", () => {
    const at = earliestValidStart(P, ROOM, 60, T("2026-12-03T18:30:00"));
    expect(at?.toISOString()).toBe(T("2026-12-04T07:00:00").toISOString());
  });
  it("waits for opening time", () => {
    expect(earliestValidStart(P, ROOM, 60, T("2026-12-03T01:00:00"))?.toISOString()).toBe(T("2026-12-03T07:00:00").toISOString());
  });
});

describe("reschedule cut-offs", () => {
  const b = (start: string, end: string) => ({ start: T(start), end: T(end) });
  it("1h booking: until 1 hour before", () => {
    expect(rescheduleCutoffViolation(P, b("2026-12-03T11:00:00", "2026-12-03T12:00:00"), NOW)).toBeNull();
    expect(rescheduleCutoffViolation(P, b("2026-12-03T10:45:00", "2026-12-03T11:45:00"), NOW)?.code).toBe("RESCHEDULE_CUTOFF");
  });
  it("up to 4h: 3 hours before; longer: 6 hours before", () => {
    expect(rescheduleCutoffViolation(P, b("2026-12-03T13:00:00", "2026-12-03T15:00:00"), NOW)).toBeNull();
    expect(rescheduleCutoffViolation(P, b("2026-12-03T12:45:00", "2026-12-03T14:45:00"), NOW)).not.toBeNull();
    expect(rescheduleCutoffViolation(P, b("2026-12-03T16:00:00", "2026-12-03T21:00:00"), NOW)).toBeNull();
    expect(rescheduleCutoffViolation(P, b("2026-12-03T15:45:00", "2026-12-03T20:45:00"), NOW)).not.toBeNull();
  });
});
