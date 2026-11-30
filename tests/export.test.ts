import { describe, expect, it } from "vitest";
import { googleCalendarUrl } from "@/lib/calendar-link";
import { toCsv, type Analytics } from "@/server/services/analytics.service";

describe("googleCalendarUrl", () => {
  it("builds a template link with UTC basic-format dates", () => {
    const url = new URL(
      googleCalendarUrl({ title: "CTF practice", code: "RV-7K2Q9", start: "2026-12-03T14:00:00+06:00", end: "2026-12-03T16:00:00+06:00", location: "CR-401", link: "https://x/b/1" }),
    );
    expect(url.origin + url.pathname).toBe("https://calendar.google.com/calendar/render");
    expect(url.searchParams.get("action")).toBe("TEMPLATE");
    expect(url.searchParams.get("dates")).toBe("20261203T080000Z/20261203T100000Z");
    expect(url.searchParams.get("details")).toContain("RV-7K2Q9");
  });
});

describe("analytics CSV", () => {
  const a = {
    utilisation: [{ room: "CR-401", pct: 12.5 }],
    heatmap: { hours: [7, 8], rows: [{ room: "CR-401", cells: [0, 30] }] },
    byType: [{ label: "Classroom", value: 3 }],
    byPurpose: [{ label: '=HYPERLINK("x")', value: 1 }],
    byRole: [],
    peakHours: [],
  } as unknown as Analytics;

  it("quotes cells and uses CRLF rows", () => {
    expect(toCsv(a, "utilisation")).toBe('"Room","Utilisation %"\r\n"CR-401","12.5"\r\n');
    expect(toCsv(a, "heatmap")).toBe('"Room","7:00","8:00"\r\n"CR-401","0","30"\r\n');
  });
  it("neutralises spreadsheet formula injection", () => {
    expect(toCsv(a, "purpose")).toContain(`"'=HYPERLINK(""x"")"`);
  });
  it("rejects unknown tables", () => {
    expect(toCsv(a, "users")).toBeNull();
  });
});
