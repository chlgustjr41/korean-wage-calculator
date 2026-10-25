import { describe, expect, it } from "vitest";
import { matchesCondition, resolveSegment } from "../resolve";
import { buildWorkerContext } from "../contract";
import type { Segment } from "../segments";
import type { SegmentRule, Worker } from "../types";

const worker: Worker = {
  id: "w1", name: "A", hourlyWage: 11000, startDate: null, endDate: null, restWeekday: 0,
  contract: { 1: { start: "10:00", end: "16:00", breakMinutes: 30 }, 3: { start: "10:00", end: "16:00", breakMinutes: 30 } },
  active: true,
};
const ctx = buildWorkerContext(worker);
const seg = (over: Partial<Segment>): Segment => ({
  workerId: "w1", shiftId: "s", date: "2026-10-05", weekId: "2026-10-05", dayType: "weekday",
  startMin: 1320, endMin: 1440, minutes: 120, dailyBefore: 0, weeklyBefore: 0, ...over,
});
const rule = (over: Partial<SegmentRule>): SegmentRule => ({
  id: "r", name: "rule", builtin: false, category: "BASE", conditions: [],
  effect: { mode: "multiplier", value: 1, rateBase: "workerWage" }, ...over,
});

describe("matchesCondition", () => {
  it("timeOfDay with a wrapping window", () => {
    const c = { kind: "timeOfDay", from: "22:00", to: "06:00" } as const;
    expect(matchesCondition(c, seg({ startMin: 1320, endMin: 1440, minutes: 120 }), ctx)).toBe(true);
    expect(matchesCondition(c, seg({ startMin: 1440, endMin: 1560, minutes: 120 }), ctx)).toBe(true);
    expect(matchesCondition(c, seg({ startMin: 1200, endMin: 1320, minutes: 120 }), ctx)).toBe(false);
  });
  it("timeOfDay with a plain window", () => {
    const c = { kind: "timeOfDay", from: "09:00", to: "18:00" } as const;
    expect(matchesCondition(c, seg({ startMin: 600, endMin: 720, minutes: 120 }), ctx)).toBe(true);
    expect(matchesCondition(c, seg({ startMin: 1020, endMin: 1140, minutes: 120 }), ctx)).toBe(false);
  });
  it("dayType and weekday", () => {
    expect(matchesCondition({ kind: "dayType", in: ["holiday", "restday"] }, seg({ dayType: "restday" }), ctx)).toBe(true);
    expect(matchesCondition({ kind: "dayType", in: ["holiday"] }, seg({ dayType: "weekend" }), ctx)).toBe(false);
    expect(matchesCondition({ kind: "weekday", in: [1] }, seg({ date: "2026-10-05" }), ctx)).toBe(true);
    expect(matchesCondition({ kind: "weekday", in: [0] }, seg({ date: "2026-10-05" }), ctx)).toBe(false);
  });
  it("contract thresholds; a non-contracted weekday is beyond from the first minute", () => {
    expect(matchesCondition({ kind: "beyondContractDaily" }, seg({ date: "2026-10-05", dailyBefore: 329 }), ctx)).toBe(false);
    expect(matchesCondition({ kind: "beyondContractDaily" }, seg({ date: "2026-10-05", dailyBefore: 330 }), ctx)).toBe(true);
    expect(matchesCondition({ kind: "beyondContractDaily" }, seg({ date: "2026-10-06", dailyBefore: 0 }), ctx)).toBe(true);
    expect(matchesCondition({ kind: "beyondContractWeekly" }, seg({ weeklyBefore: 660 }), ctx)).toBe(true);
    expect(matchesCondition({ kind: "beyondContractWeekly" }, seg({ weeklyBefore: 600 }), ctx)).toBe(false);
  });
  it("contract thresholds never match an uncontracted worker", () => {
    const bare = buildWorkerContext({ ...worker, contract: {} });
    expect(matchesCondition({ kind: "beyondContractDaily" }, seg({ dailyBefore: 0 }), bare)).toBe(false);
    expect(matchesCondition({ kind: "beyondContractWeekly" }, seg({ weeklyBefore: 0 }), bare)).toBe(false);
  });
  it("fixed hour thresholds", () => {
    expect(matchesCondition({ kind: "beyondHoursDaily", hours: 8 }, seg({ dailyBefore: 480 }), ctx)).toBe(true);
    expect(matchesCondition({ kind: "withinHoursDaily", hours: 8 }, seg({ dailyBefore: 360, minutes: 120 }), ctx)).toBe(true);
    expect(matchesCondition({ kind: "withinHoursDaily", hours: 8 }, seg({ dailyBefore: 420, minutes: 120 }), ctx)).toBe(false);
    expect(matchesCondition({ kind: "beyondHoursWeekly", hours: 40 }, seg({ weeklyBefore: 2400 }), ctx)).toBe(true);
  });
  it("weeklyContractedHours compares the contract", () => {
    expect(matchesCondition({ kind: "weeklyContractedHours", op: ">=", hours: 11 }, seg({}), ctx)).toBe(true);
    expect(matchesCondition({ kind: "weeklyContractedHours", op: "<", hours: 11 }, seg({}), ctx)).toBe(false);
  });
});

describe("resolveSegment", () => {
  it("floors at 1.0 x worker wage when nothing matches", () => {
    const lines = resolveSegment(seg({ minutes: 120 }), [], ctx, 10320);
    expect(lines).toEqual([
      { category: "BASE", ruleId: "__floor__", ruleName: "기본", date: "2026-10-05", hours: 2, ratePerHour: 11000, amount: 22000 },
    ]);
  });
  it("highest won-per-hour multiplier wins and add-ons stack", () => {
    const rules = [
      rule({ id: "base", category: "BASE" }),
      rule({ id: "ot", category: "OVERTIME", conditions: [{ kind: "beyondHoursDaily", hours: 8 }], effect: { mode: "multiplier", value: 1.5, rateBase: "workerWage" } }),
      rule({ id: "hol", category: "HOLIDAY", conditions: [{ kind: "dayType", in: ["holiday"] }, { kind: "beyondHoursDaily", hours: 8 }], effect: { mode: "multiplier", value: 2, rateBase: "workerWage" } }),
      rule({ id: "night", category: "NIGHT", conditions: [{ kind: "timeOfDay", from: "22:00", to: "06:00" }], effect: { mode: "addon", value: 0.5, rateBase: "workerWage" } }),
    ];
    const lines = resolveSegment(seg({ dayType: "holiday", dailyBefore: 480, minutes: 60, startMin: 1320, endMin: 1380 }), rules, ctx, 10320);
    expect(lines.map((l) => [l.ruleId, l.amount])).toEqual([["hol", 22000], ["night", 5500]]);
  });
  it("a minimum-wage multiplier can beat the worker's own base", () => {
    const rules = [
      rule({ id: "base", category: "BASE" }),
      rule({ id: "night", category: "NIGHT", conditions: [{ kind: "timeOfDay", from: "22:00", to: "06:00" }], effect: { mode: "multiplier", value: 1.5, rateBase: "minimumWage" } }),
    ];
    const lines = resolveSegment(seg({ minutes: 60, startMin: 1320, endMin: 1380 }), rules, ctx, 10320);
    expect(lines).toHaveLength(1);
    expect(lines[0].ruleId).toBe("night");
    expect(lines[0].ratePerHour).toBe(15480);
  });
  it("ties go to the earlier rule", () => {
    const rules = [
      rule({ id: "first", category: "OVERTIME", effect: { mode: "multiplier", value: 1.5, rateBase: "workerWage" } }),
      rule({ id: "second", category: "HOLIDAY", effect: { mode: "multiplier", value: 1.5, rateBase: "workerWage" } }),
    ];
    expect(resolveSegment(seg({ minutes: 60 }), rules, ctx, 10320)[0].ruleId).toBe("first");
  });
});
