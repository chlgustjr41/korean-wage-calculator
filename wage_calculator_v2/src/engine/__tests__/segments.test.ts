import { describe, expect, it } from "vitest";
import { buildSegments, collectSegmentOptions, paidIntervals, type SegmentOptions } from "../segments";
import { buildWorkerContext } from "../contract";
import { computePeriod } from "../week";
import type { DayCalendar, Shift, Worker, WeekDefinition, SegmentRule } from "../types";

const week: WeekDefinition = {
  mode: "weekday", startWeekday: 1, startDayOfMonth: 1, remainder: "separate",
  monthAttribution: "weekEnd", hourLimitWarning: null,
};
const period = computePeriod(week, 2026, 10);
const calendar: DayCalendar = { weekendWeekdays: [0, 6], overrides: {}, customTypes: [] };
const worker: Worker = {
  id: "w1", name: "A", hourlyWage: 10320, startDate: null, endDate: null, restWeekday: 0,
  contract: { 2: { start: "17:00", end: "23:00", breakMinutes: 30 } }, active: true,
};
const ctx = buildWorkerContext(worker);
const none: SegmentOptions = { timeWindows: [], dailyThresholds: [], weeklyThresholds: [], useContractDaily: false, useContractWeekly: false };
const shift = (over: Partial<Shift>): Shift => ({
  id: "s", workerId: "w1", date: "2026-10-07", start: "10:00", end: "16:00", breaks: [], kind: "work", ...over,
});

describe("paidIntervals", () => {
  it("subtracts a break", () => {
    expect(paidIntervals(shift({ breaks: [{ start: "12:30", end: "13:00" }] }))).toEqual([
      { s: 600, e: 750 }, { s: 780, e: 960 },
    ]);
  });
  it("handles a shift and break past midnight", () => {
    expect(paidIntervals(shift({ start: "18:00", end: "02:00", breaks: [{ start: "23:30", end: "00:30" }] }))).toEqual([
      { s: 1080, e: 1410 }, { s: 1470, e: 1560 },
    ]);
  });
  it("clips a break that starts before the shift", () => {
    expect(paidIntervals(shift({ start: "10:00", end: "12:00", breaks: [{ start: "09:00", end: "10:30" }] }))).toEqual([
      { s: 630, e: 720 },
    ]);
  });
});

describe("buildSegments", () => {
  it("cuts at time windows and midnight", () => {
    const segs = buildSegments({
      ctx, period, calendar, shifts: [shift({ start: "18:00", end: "02:00" })],
      options: { ...none, timeWindows: [{ from: "22:00", to: "06:00" }] },
    });
    expect(segs.map((s) => [s.startMin, s.endMin])).toEqual([[1080, 1320], [1320, 1440], [1440, 1560]]);
    expect(segs.map((s) => s.dailyBefore)).toEqual([0, 240, 360]);
    expect(segs[0].date).toBe("2026-10-07");
    expect(segs[0].weekId).toBe("2026-10-05");
    expect(segs[0].dayType).toBe("weekday");
  });
  it("cuts at the daily contract threshold measured in paid minutes", () => {
    const segs = buildSegments({
      ctx, period, calendar,
      shifts: [shift({ date: "2026-10-06", start: "17:00", end: "01:00", breaks: [{ start: "19:00", end: "19:30" }] })],
      options: { ...none, useContractDaily: true, timeWindows: [{ from: "22:00", to: "06:00" }] },
    });
    // paid: 17:00-19:00 (120) then 19:30-01:00; 330 paid minutes are reached at 23:00
    expect(segs.map((s) => [s.startMin, s.endMin])).toEqual([
      [1020, 1140], [1170, 1320], [1320, 1380], [1380, 1440], [1440, 1500],
    ]);
    expect(segs[3].dailyBefore).toBe(330);
  });
  it("accumulates daily and weekly minutes across shifts", () => {
    const segs = buildSegments({
      ctx, period, calendar,
      shifts: [
        shift({ id: "a", date: "2026-10-07", start: "10:00", end: "12:00" }),
        shift({ id: "b", date: "2026-10-07", start: "14:00", end: "16:00" }),
        shift({ id: "c", date: "2026-10-08", start: "10:00", end: "13:00" }),
      ],
      options: { ...none, weeklyThresholds: [300] },
    });
    expect(segs.map((s) => [s.shiftId, s.dailyBefore, s.weeklyBefore, s.minutes])).toEqual([
      ["a", 0, 0, 120], ["b", 120, 120, 120], ["c", 0, 240, 60], ["c", 60, 300, 120],
    ]);
  });
  it("skips leave shifts and shifts outside the period", () => {
    const segs = buildSegments({
      ctx, period, calendar,
      shifts: [shift({ kind: "leave" }), shift({ date: "2026-11-03" })],
      options: none,
    });
    expect(segs).toEqual([]);
  });
});

describe("collectSegmentOptions", () => {
  it("gathers windows and thresholds from rules", () => {
    const rules: SegmentRule[] = [
      { id: "1", name: "n", builtin: false, category: "NIGHT", conditions: [{ kind: "timeOfDay", from: "22:00", to: "06:00" }], effect: { mode: "addon", value: 0.5, rateBase: "workerWage" } },
      { id: "2", name: "h", builtin: false, category: "HOLIDAY", conditions: [{ kind: "withinHoursDaily", hours: 8 }, { kind: "beyondContractDaily" }], effect: { mode: "multiplier", value: 1.5, rateBase: "workerWage" } },
      { id: "3", name: "o", builtin: false, category: "OVERTIME", conditions: [{ kind: "beyondHoursWeekly", hours: 40 }, { kind: "beyondContractWeekly" }], effect: { mode: "multiplier", value: 1.5, rateBase: "workerWage" } },
    ];
    expect(collectSegmentOptions(rules)).toEqual({
      timeWindows: [{ from: "22:00", to: "06:00" }],
      dailyThresholds: [480],
      weeklyThresholds: [2400],
      useContractDaily: true,
      useContractWeekly: true,
    });
  });
});
