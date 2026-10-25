import { describe, expect, it } from "vitest";
import { fillFromContract, shiftFromContract, shiftsOverlap } from "../shiftUtils";
import { computePeriod, type Shift, type Worker } from "@/engine";

const worker: Worker = {
  id: "w", name: "A", hourlyWage: 10320, startDate: "2026-10-07", endDate: null, restWeekday: 0,
  contract: { 1: { start: "10:00", end: "16:00", breakMinutes: 30 }, 3: { start: "18:00", end: "02:00", breakMinutes: 60 } },
  active: true,
};
const period = computePeriod({ mode: "weekday", startWeekday: 1, startDayOfMonth: 1, remainder: "separate", monthAttribution: "weekEnd", hourLimitWarning: null }, 2026, 10);

describe("shiftFromContract", () => {
  it("places one break at the midpoint", () => {
    const s = shiftFromContract(worker, "2026-10-05")!;
    expect(s).toMatchObject({ start: "10:00", end: "16:00", breaks: [{ start: "12:45", end: "13:15" }] });
    const n = shiftFromContract(worker, "2026-10-07")!;
    expect(n.breaks).toEqual([{ start: "21:30", end: "22:30" }]);
    expect(shiftFromContract(worker, "2026-10-06")).toBeNull();
  });
});

describe("fillFromContract", () => {
  it("creates shifts for contracted days in the period without one, respecting the start date", () => {
    const existing: Shift[] = [{ id: "x", workerId: "w", date: "2026-10-12", start: "10:00", end: "16:00", breaks: [], kind: "work" }];
    const created = fillFromContract([worker], existing, period);
    expect(created.map((s) => s.date)).toEqual(["2026-10-07", "2026-10-14", "2026-10-19", "2026-10-21"]);
  });
});

describe("shiftsOverlap", () => {
  const a: Shift = { id: "a", workerId: "w", date: "2026-10-05", start: "10:00", end: "16:00", breaks: [], kind: "work" };
  it("detects overlap on the same day and across midnight", () => {
    expect(shiftsOverlap(a, { ...a, id: "b", start: "15:00", end: "18:00" })).toBe(true);
    expect(shiftsOverlap(a, { ...a, id: "b", start: "16:00", end: "18:00" })).toBe(false);
    const night: Shift = { ...a, id: "n", date: "2026-10-04", start: "20:00", end: "11:00" };
    expect(shiftsOverlap(night, a)).toBe(true);
    expect(shiftsOverlap({ ...night, end: "09:00" }, a)).toBe(false);
  });
});
