import { describe, expect, it } from "vitest";
import { buildPreviewInput, type PreviewSample } from "../preview";
import { NIGHT_RULE, WEEKLY_REST_LEGAL_RULE, calculateMonth } from "@/engine";

const sample: PreviewSample = {
  hourlyWage: 10000, weeklyContractedHours: 20, contractedHoursThatDay: 5,
  date: "2026-10-05", start: "18:00", end: "24:00", breakMinutes: 0, dayType: "weekday",
};

describe("buildPreviewInput", () => {
  it("runs a night add-on on the sample shift", () => {
    const r = calculateMonth(buildPreviewInput(NIGHT_RULE, sample, 10320));
    const w = r.workers[0];
    expect(w.hours.BASE).toBe(6);
    expect(w.hours.NIGHT).toBe(2);
    expect(w.totals.NIGHT).toBe(2 * 0.5 * 10000);
  });
  it("gives the weekly-rest rule a fully attended week", () => {
    const r = calculateMonth(buildPreviewInput(WEEKLY_REST_LEGAL_RULE, sample, 10320));
    expect(r.workers[0].totals.WEEKLY_REST).toBeCloseTo((20 / 40) * 8 * 10000, 6);
  });
  it("marks the sample date with the chosen day type", () => {
    const input = buildPreviewInput(NIGHT_RULE, { ...sample, dayType: "holiday" }, 10320);
    expect(input.config.calendar.overrides["2026-10-05"]).toBe("holiday");
    const rest = buildPreviewInput(NIGHT_RULE, { ...sample, dayType: "restday" }, 10320);
    expect(rest.workers[0].restWeekday).toBe(1);
  });
  it("uses the neighbouring month when the date's week belongs to it (weekEnd attribution)", () => {
    // Fri 2026-10-30 is in the week Mon 10-26 .. Sun 11-01, which belongs to November.
    const input = buildPreviewInput(NIGHT_RULE, { ...sample, date: "2026-10-30" }, 10320);
    expect(input.month).toBe(11);
    const w = calculateMonth(input).workers[0];
    const night = w.lines.filter((l) => l.ruleId === NIGHT_RULE.id);
    expect(night).toHaveLength(1);
    expect(night[0].hours).toBe(2);
    expect(w.hours.BASE).toBe(6);
  });
});
