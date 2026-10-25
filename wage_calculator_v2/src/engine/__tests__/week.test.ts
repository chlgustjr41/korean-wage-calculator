import { describe, expect, it } from "vitest";
import { computePeriod, weekForDate } from "../week";
import type { WeekDefinition } from "../types";

const weekday = (over: Partial<WeekDefinition> = {}): WeekDefinition => ({
  mode: "weekday",
  startWeekday: 1,
  startDayOfMonth: 1,
  remainder: "separate",
  monthAttribution: "weekEnd",
  hourLimitWarning: null,
  ...over,
});

const date = (over: Partial<WeekDefinition> = {}): WeekDefinition => ({
  mode: "date",
  startWeekday: 1,
  startDayOfMonth: 1,
  remainder: "separate",
  monthAttribution: "weekEnd",
  hourLimitWarning: null,
  ...over,
});

describe("computePeriod, weekday mode", () => {
  it("weekEnd: October 2026 owns the four Monday weeks ending in October", () => {
    const p = computePeriod(weekday(), 2026, 10);
    expect(p.weeks.map((w) => w.id)).toEqual(["2026-09-28", "2026-10-05", "2026-10-12", "2026-10-19"]);
    expect(p.start).toBe("2026-09-28");
    expect(p.end).toBe("2026-10-25");
  });
  it("weekStart: owns weeks starting in October", () => {
    const p = computePeriod(weekday({ monthAttribution: "weekStart" }), 2026, 10);
    expect(p.weeks.map((w) => w.id)).toEqual(["2026-10-05", "2026-10-12", "2026-10-19", "2026-10-26"]);
    expect(p.end).toBe("2026-11-01");
  });
  it("majority: owns weeks with four or more October days", () => {
    const p = computePeriod(weekday({ monthAttribution: "majority" }), 2026, 10);
    expect(p.weeks.map((w) => w.id)).toEqual([
      "2026-09-28", "2026-10-05", "2026-10-12", "2026-10-19", "2026-10-26",
    ]);
  });
  it("Sunday start: October 2026 owns five weeks under weekEnd", () => {
    const p = computePeriod(weekday({ startWeekday: 0 }), 2026, 10);
    expect(p.weeks[0]).toEqual({ id: "2026-09-27", start: "2026-09-27", end: "2026-10-03" });
    expect(p.weeks).toHaveLength(5);
    expect(p.end).toBe("2026-10-31");
  });
  it("year boundary: the week of 28 Dec 2026 belongs to January 2027 under weekEnd", () => {
    const dec = computePeriod(weekday(), 2026, 12);
    const jan = computePeriod(weekday(), 2027, 1);
    expect(dec.weeks.map((w) => w.id)).not.toContain("2026-12-28");
    expect(jan.weeks[0].id).toBe("2026-12-28");
  });
});

describe("computePeriod, date mode", () => {
  it("start day 1, separate: five blocks with a three-day tail", () => {
    const p = computePeriod(date(), 2026, 10);
    expect(p.start).toBe("2026-10-01");
    expect(p.end).toBe("2026-10-31");
    expect(p.weeks.map((w) => [w.start, w.end])).toEqual([
      ["2026-10-01", "2026-10-07"],
      ["2026-10-08", "2026-10-14"],
      ["2026-10-15", "2026-10-21"],
      ["2026-10-22", "2026-10-28"],
      ["2026-10-29", "2026-10-31"],
    ]);
  });
  it("start day 1, merge: the tail joins the previous block", () => {
    const p = computePeriod(date({ remainder: "merge" }), 2026, 10);
    expect(p.weeks).toHaveLength(4);
    expect(p.weeks[3]).toEqual({ id: "2026-10-22", start: "2026-10-22", end: "2026-10-31" });
  });
  it("start day 15: the period runs to the 14th of the next month", () => {
    const p = computePeriod(date({ startDayOfMonth: 15 }), 2026, 10);
    expect(p.start).toBe("2026-10-15");
    expect(p.end).toBe("2026-11-14");
    expect(p.weeks[2]).toEqual({ id: "2026-10-29", start: "2026-10-29", end: "2026-11-04" });
    expect(p.weeks.at(-1)).toEqual({ id: "2026-11-12", start: "2026-11-12", end: "2026-11-14" });
  });
});

describe("weekForDate", () => {
  it("finds the containing week or undefined", () => {
    const p = computePeriod(weekday(), 2026, 10);
    expect(weekForDate(p, "2026-10-04")?.id).toBe("2026-09-28");
    expect(weekForDate(p, "2026-10-05")?.id).toBe("2026-10-05");
    expect(weekForDate(p, "2026-10-26")).toBeUndefined();
  });
});
