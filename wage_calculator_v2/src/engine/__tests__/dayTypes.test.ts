import { describe, expect, it } from "vitest";
import { resolveDayType } from "../dayTypes";
import type { DayCalendar } from "../types";

const calendar: DayCalendar = {
  weekendWeekdays: [0, 6],
  overrides: { "2026-10-09": "holiday", "2026-05-01": "laborday" },
  customTypes: [],
};

describe("resolveDayType", () => {
  it("override wins over everything", () => {
    expect(resolveDayType(calendar, { restWeekday: 5 }, "2026-10-09")).toBe("holiday");
    expect(resolveDayType(calendar, null, "2026-05-01")).toBe("laborday");
  });
  it("rest day beats weekend", () => {
    expect(resolveDayType(calendar, { restWeekday: 0 }, "2026-10-04")).toBe("restday");
  });
  it("weekend then weekday", () => {
    expect(resolveDayType(calendar, { restWeekday: 1 }, "2026-10-03")).toBe("weekend");
    expect(resolveDayType(calendar, null, "2026-10-07")).toBe("weekday");
  });
});
