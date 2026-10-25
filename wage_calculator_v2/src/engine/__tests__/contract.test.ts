import { describe, expect, it } from "vitest";
import { buildWorkerContext, contractMinutes, isEmployedOn } from "../contract";
import type { Worker } from "../types";

const worker: Worker = {
  id: "w1",
  name: "A",
  hourlyWage: 10320,
  startDate: "2026-10-01",
  endDate: null,
  restWeekday: 0,
  contract: {
    0: null,
    1: { start: "10:00", end: "16:00", breakMinutes: 30 },
    2: null,
    3: { start: "10:00", end: "16:00", breakMinutes: 30 },
    4: null,
    5: { start: "22:00", end: "03:30", breakMinutes: 0 },
    6: null,
  },
  active: true,
};

describe("contract", () => {
  it("computes contracted minutes, including past midnight", () => {
    expect(contractMinutes(worker.contract[1])).toBe(330);
    expect(contractMinutes(worker.contract[5])).toBe(330);
    expect(contractMinutes(null)).toBe(0);
  });
  it("builds the worker context", () => {
    const ctx = buildWorkerContext(worker);
    expect(ctx.contractedMinutesByWeekday).toEqual([0, 330, 0, 330, 0, 330, 0]);
    expect(ctx.contractedWeeklyMinutes).toBe(990);
    expect(ctx.uncontracted).toBe(false);
  });
  it("flags an uncontracted worker", () => {
    const ctx = buildWorkerContext({ ...worker, contract: {} });
    expect(ctx.uncontracted).toBe(true);
    expect(ctx.contractedWeeklyMinutes).toBe(0);
  });
  it("checks employment range", () => {
    expect(isEmployedOn(worker, "2026-09-30")).toBe(false);
    expect(isEmployedOn(worker, "2026-10-01")).toBe(true);
    expect(isEmployedOn({ ...worker, endDate: "2026-10-15" }, "2026-10-16")).toBe(false);
  });
});
