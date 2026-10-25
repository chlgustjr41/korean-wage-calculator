import { describe, expect, it } from "vitest";
import { paidHolidayLines } from "../paidHoliday";
import { buildWorkerContext } from "../contract";
import { computePeriod } from "../week";
import type { DayCalendar, PaidHolidayRule, WeekDefinition, Worker } from "../types";

const week: WeekDefinition = {
  mode: "weekday", startWeekday: 1, startDayOfMonth: 1, remainder: "separate",
  monthAttribution: "weekEnd", hourLimitWarning: null,
};
const period = computePeriod(week, 2026, 10);
const calendar: DayCalendar = {
  weekendWeekdays: [0, 6],
  overrides: { "2026-10-03": "holiday", "2026-10-05": "holiday", "2026-10-09": "holiday" },
  customTypes: [],
};
const rule: PaidHolidayRule = {
  id: "ph", name: "공휴일", builtin: true, category: "PAID_HOLIDAY", dayTypes: ["holiday"],
  requireScheduledDay: true, minWeeklyContractedHours: 15, hoursBasis: "contractedThatDay", fixedHours: null,
  rateBase: "workerWage", multiplier: 1,
};
const worker: Worker = {
  id: "w1", name: "A", hourlyWage: 10320, startDate: null, endDate: null, restWeekday: 0,
  contract: {
    1: { start: "10:00", end: "16:00", breakMinutes: 30 },
    3: { start: "10:00", end: "16:00", breakMinutes: 30 },
    5: { start: "10:00", end: "16:00", breakMinutes: 30 },
  },
  active: true,
};

describe("paidHolidayLines", () => {
  it("pays contracted hours on scheduled holidays only", () => {
    const lines = paidHolidayLines([rule], buildWorkerContext(worker), period, calendar, 10320);
    expect(lines.map((l) => [l.date, l.hours, l.amount])).toEqual([
      ["2026-10-05", 5.5, 5.5 * 10320],
      ["2026-10-09", 5.5, 5.5 * 10320],
    ]);
  });
  it("skips workers under the weekly minimum", () => {
    const small = { ...worker, contract: { 5: worker.contract[5] } };
    expect(paidHolidayLines([rule], buildWorkerContext(small), period, calendar, 10320)).toEqual([]);
  });
  it("without requireScheduledDay a fixed-hours rule pays every matching date", () => {
    const fixed: PaidHolidayRule = { ...rule, id: "fx", requireScheduledDay: false, minWeeklyContractedHours: null, hoursBasis: "fixed", fixedHours: 4 };
    const lines = paidHolidayLines([fixed], buildWorkerContext(worker), period, calendar, 10320);
    expect(lines.map((l) => l.date)).toEqual(["2026-10-03", "2026-10-05", "2026-10-09"]);
    expect(lines[0].hours).toBe(4);
  });
  it("keeps only the highest amount when rules overlap on a date", () => {
    const bigger: PaidHolidayRule = { ...rule, id: "big", multiplier: 2 };
    const lines = paidHolidayLines([rule, bigger], buildWorkerContext(worker), period, calendar, 10320);
    expect(lines.map((l) => l.ruleId)).toEqual(["big", "big"]);
  });
  it("respects the employment range", () => {
    const late = { ...worker, startDate: "2026-10-08" };
    expect(paidHolidayLines([rule], buildWorkerContext(late), period, calendar, 10320).map((l) => l.date)).toEqual(["2026-10-09"]);
  });
});
