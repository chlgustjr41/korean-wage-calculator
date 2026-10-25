import { describe, expect, it } from "vitest";
import { normalizeConfig, normalizeRule, normalizeShift, normalizeWorker } from "../normalize";

describe("normalize", () => {
  it("fills dropped arrays and nulls on a config", () => {
    const c = normalizeConfig({
      id: "c", name: "n", builtin: false, schemaVersion: 1, minimumWage: 10320,
      week: { mode: "weekday", startWeekday: 1, startDayOfMonth: 1, remainder: "separate", monthAttribution: "weekEnd" },
      calendar: { weekendWeekdays: [0, 6] },
      rules: [
        { id: "b", name: "b", builtin: false, category: "BASE", effect: { mode: "multiplier", value: 1, rateBase: "workerWage" } },
        { id: "w", name: "w", builtin: false, category: "WEEKLY_REST", basis: "actual", minWeeklyHours: 15, requireAttendance: false, requireEmployedThroughRestDay: false, divisor: 5, unitHours: 1, rateBase: "minimumWage", multiplier: 1 },
        { id: "p", name: "p", builtin: false, category: "PAID_HOLIDAY", dayTypes: ["laborday"], requireScheduledDay: true, hoursBasis: "contractedThatDay", rateBase: "workerWage", multiplier: 1 },
      ],
    });
    expect(c.week.hourLimitWarning).toBeNull();
    expect(c.calendar.overrides).toEqual({});
    expect(c.calendar.customTypes).toEqual([]);
    expect(c.rules[0]).toMatchObject({ conditions: [] });
    expect(c.rules[1]).toMatchObject({ capHours: null });
    expect(c.rules[2]).toMatchObject({ minWeeklyContractedHours: null, fixedHours: null });
  });
  it("fills a condition's dropped list", () => {
    const r = normalizeRule({ id: "x", name: "x", builtin: false, category: "HOLIDAY", conditions: [{ kind: "dayType" }], effect: { mode: "multiplier", value: 1.5, rateBase: "workerWage" } });
    expect(r).toMatchObject({ conditions: [{ kind: "dayType", in: [] }] });
  });
  it("turns an array-shaped contract back into an object and restores nulls", () => {
    const w = normalizeWorker({ id: "w", name: "A", hourlyWage: 10320, contract: [null, { start: "10:00", end: "16:00", breakMinutes: 30 }], active: true });
    expect(w.contract).toEqual({ 1: { start: "10:00", end: "16:00", breakMinutes: 30 } });
    expect(w.startDate).toBeNull();
    expect(w.endDate).toBeNull();
    expect(w.restWeekday).toBeNull();
  });
  it("fills shift defaults", () => {
    const s = normalizeShift({ id: "s", workerId: "w", date: "2026-10-07", start: "10:00", end: "16:00" });
    expect(s.breaks).toEqual([]);
    expect(s.kind).toBe("work");
  });
});
