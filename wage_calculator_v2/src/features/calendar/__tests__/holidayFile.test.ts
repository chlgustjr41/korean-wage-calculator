import { describe, expect, it } from "vitest";
import { parseHolidayFile, SHIPPED_HOLIDAY_FILES } from "../holidayFile";

describe("holidayFile", () => {
  it("ships 2026", () => {
    expect(SHIPPED_HOLIDAY_FILES.map((f) => f.year)).toEqual([2026]);
    expect(SHIPPED_HOLIDAY_FILES[0].days["2026-05-01"]).toBe("laborday");
  });
  it("parses a valid file and rejects a bad one", () => {
    const ok = parseHolidayFile(JSON.stringify({ year: 2027, days: { "2027-01-01": "holiday" } }));
    expect(ok.ok && ok.file.days["2027-01-01"]).toBe("holiday");
    expect(parseHolidayFile(JSON.stringify({ days: { "x": "holiday" } })).ok).toBe(false);
    expect(parseHolidayFile("nope").ok).toBe(false);
  });
});
