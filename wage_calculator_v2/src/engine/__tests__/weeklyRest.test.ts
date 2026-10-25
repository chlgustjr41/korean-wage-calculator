import { describe, expect, it } from "vitest";
import { weeklyRestLines } from "../weeklyRest";
import { buildWorkerContext } from "../contract";
import { computePeriod } from "../week";
import type { Shift, WeekDefinition, WeeklyRestRule, Worker } from "../types";

const week: WeekDefinition = {
  mode: "weekday", startWeekday: 1, startDayOfMonth: 1, remainder: "separate",
  monthAttribution: "weekEnd", hourLimitWarning: null,
};
const period = computePeriod(week, 2026, 10); // weeks 09-28, 10-05, 10-12, 10-19
const legal: WeeklyRestRule = {
  id: "wr", name: "주휴", builtin: true, category: "WEEKLY_REST", basis: "contracted", minWeeklyHours: 15,
  requireAttendance: true, requireEmployedThroughRestDay: true, capHours: 40, divisor: 40, unitHours: 8,
  rateBase: "workerWage", multiplier: 1,
};
const legacy: WeeklyRestRule = {
  ...legal, id: "legacy", basis: "actual", requireAttendance: false, requireEmployedThroughRestDay: false,
  capHours: null, divisor: 5, unitHours: 1, rateBase: "minimumWage",
};
const mwf: Worker = {
  id: "w1", name: "A", hourlyWage: 10320, startDate: null, endDate: null, restWeekday: 0,
  contract: {
    1: { start: "10:00", end: "16:00", breakMinutes: 30 },
    3: { start: "10:00", end: "16:00", breakMinutes: 30 },
    5: { start: "10:00", end: "16:00", breakMinutes: 30 },
  },
  active: true,
};
const work = (date: string, over: Partial<Shift> = {}): Shift => ({
  id: date, workerId: "w1", date, start: "10:00", end: "16:00", breaks: [{ start: "12:30", end: "13:00" }], kind: "work", ...over,
});
const fullMonth = [
  "2026-09-28", "2026-09-30", "2026-10-02", "2026-10-05", "2026-10-07", "2026-10-09",
  "2026-10-12", "2026-10-14", "2026-10-16", "2026-10-19", "2026-10-21", "2026-10-23",
].map((d) => work(d));

describe("weeklyRestLines, legal rule", () => {
  it("pays 16.5/40*8 = 3.3 h for each fully attended week", () => {
    const lines = weeklyRestLines(legal, buildWorkerContext(mwf), period, fullMonth, 10320);
    expect(lines).toHaveLength(4);
    expect(lines[0]).toMatchObject({ category: "WEEKLY_REST", ruleId: "wr", ruleName: "주휴", weekId: "2026-09-28", ratePerHour: 10320 });
    expect(lines[0].hours).toBeCloseTo(3.3, 10);
    expect(lines[0].amount).toBeCloseTo(34056, 6);
  });
  it("forfeits a week with an absence, but a leave entry counts as attended", () => {
    const absent = fullMonth.filter((s) => s.date !== "2026-10-07");
    expect(weeklyRestLines(legal, buildWorkerContext(mwf), period, absent, 10320).map((l) => l.weekId)).toEqual([
      "2026-09-28", "2026-10-12", "2026-10-19",
    ]);
    const leave = [...absent, work("2026-10-07", { kind: "leave" })];
    expect(weeklyRestLines(legal, buildWorkerContext(mwf), period, leave, 10320)).toHaveLength(4);
  });
  it("ignores workers under the minimum and caps at the cap", () => {
    const small = { ...mwf, contract: { 1: mwf.contract[1] } };
    expect(weeklyRestLines(legal, buildWorkerContext(small), period, fullMonth, 10320)).toEqual([]);
    const big: Worker = { ...mwf, contract: Object.fromEntries([1, 2, 3, 4, 5, 6].map((d) => [d, { start: "09:00", end: "18:00", breakMinutes: 60 }])) };
    // 48 contracted hours; only the first week is fully attended, so exactly one line, capped at 40/40*8 = 8 h
    const dates = ["2026-09-28", "2026-09-29", "2026-09-30", "2026-10-01", "2026-10-02", "2026-10-03"];
    const lines = weeklyRestLines(legal, buildWorkerContext(big), period, dates.map((d) => work(d, { start: "09:00", end: "18:00", breaks: [{ start: "12:00", end: "13:00" }] })), 10320);
    expect(lines).toHaveLength(1);
    expect(lines[0].hours).toBe(8);
  });
  it("requires employment through the week's last day", () => {
    const leaving = { ...mwf, endDate: "2026-10-09" };
    const lines = weeklyRestLines(legal, buildWorkerContext(leaving), period, fullMonth, 10320);
    expect(lines.map((l) => l.weekId)).toEqual(["2026-09-28"]);
  });
});

describe("weeklyRestLines, legacy rule", () => {
  it("uses actual hours over 5 at the minimum wage with no attendance check", () => {
    const bare = { ...mwf, contract: {} };
    const shifts = ["2026-10-05", "2026-10-06", "2026-10-07", "2026-10-08", "2026-10-09"].map((d) =>
      work(d, { start: "14:00", end: "23:00", breaks: [] })
    );
    const lines = weeklyRestLines(legacy, buildWorkerContext(bare), period, shifts, 10320);
    expect(lines).toHaveLength(1);
    expect(lines[0].hours).toBe(9);
    expect(lines[0].amount).toBe(9 * 10320);
  });
});
