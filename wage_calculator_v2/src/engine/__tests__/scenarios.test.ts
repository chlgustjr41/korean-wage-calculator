import { describe, expect, it } from "vitest";
import { calculateMonth } from "../calculate";
import { OFFICIAL_5PLUS, OFFICIAL_UNDER5, cloneConfig } from "../presets";
import type { Config, Shift, Worker } from "../types";

// October 2026 with Monday weeks and weekEnd attribution owns exactly four weeks: 28 Sep to 25 Oct.
const R = 10320;

function withOverrides(config: Config, overrides: Record<string, string>): Config {
  const c = cloneConfig(config);
  c.calendar.overrides = overrides;
  return c;
}

function worker(over: Partial<Worker>): Worker {
  return { id: "w", name: "W", hourlyWage: R, startDate: null, endDate: null, restWeekday: 0, contract: {}, active: true, ...over };
}

function shift(date: string, start: string, end: string, breaks: { start: string; end: string }[] = [], over: Partial<Shift> = {}): Shift {
  return { id: `${date}-${start}`, workerId: "w", date, start, end, breaks, kind: "work", ...over };
}

function datesOf(weekdays: number[]): string[] {
  const out: string[] = [];
  const d = new Date(2026, 8, 28);
  for (let i = 0; i < 28; i++) {
    const cur = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i);
    if (weekdays.includes(cur.getDay())) {
      out.push(`${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, "0")}-${String(cur.getDate()).padStart(2, "0")}`);
    }
  }
  return out;
}

const mwfWorker = worker({
  contract: {
    1: { start: "10:00", end: "16:00", breakMinutes: 30 },
    3: { start: "10:00", end: "16:00", breakMinutes: 30 },
    5: { start: "10:00", end: "16:00", breakMinutes: 30 },
  },
});
const mwfShifts = datesOf([1, 3, 5]).map((d) => shift(d, "10:00", "16:00", [{ start: "12:30", end: "13:00" }]));
const extraSaturday = shift("2026-10-17", "18:00", "24:00");

describe("Scenario A: cafe part-timer, Mon/Wed/Fri, one extra Saturday night", () => {
  it("under 5 employees: 879,264", () => {
    const r = calculateMonth({ config: withOverrides(OFFICIAL_UNDER5, {}), workers: [mwfWorker], shifts: [...mwfShifts, extraSaturday], year: 2026, month: 10 });
    const w = r.workers[0];
    expect(w.hours.BASE).toBeCloseTo(72, 6);
    expect(w.totals.NIGHT).toBe(0);
    expect(w.totals.WEEKLY_REST).toBeCloseTo(136224, 2);
    expect(w.gross).toBeCloseTo(879264, 2);
  });
  it("5 or more employees: 920,544", () => {
    const r = calculateMonth({ config: withOverrides(OFFICIAL_5PLUS, {}), workers: [mwfWorker], shifts: [...mwfShifts, extraSaturday], year: 2026, month: 10 });
    const w = r.workers[0];
    expect(w.hours.OVERTIME).toBeCloseTo(6, 6);
    expect(w.totals.OVERTIME).toBeCloseTo(92880, 2);
    expect(w.hours.NIGHT).toBeCloseTo(2, 6);
    expect(w.totals.NIGHT).toBeCloseTo(10320, 2);
    expect(w.gross).toBeCloseTo(920544, 2);
  });
});

describe("Scenario B: restaurant part-timer, Tue-Sat evenings", () => {
  const tueSat = worker({
    contract: Object.fromEntries([2, 3, 4, 5, 6].map((d) => [d, { start: "17:00", end: "23:00", breakMinutes: 30 }])),
  });
  const shifts = datesOf([2, 3, 4, 5, 6])
    .filter((d) => d !== "2026-10-08")
    .map((d) => (d === "2026-10-17"
      ? shift(d, "17:00", "01:00", [{ start: "19:00", end: "19:30" }])
      : shift(d, "17:00", "23:00", [{ start: "19:00", end: "19:30" }])));
  it("5+: 1,473,180 with one absence, one late stay and worked 한글날", () => {
    const r = calculateMonth({ config: withOverrides(OFFICIAL_5PLUS, { "2026-10-09": "holiday" }), workers: [tueSat], shifts, year: 2026, month: 10 });
    const w = r.workers[0];
    expect(w.hours.BASE).toBeCloseTo(99, 6);
    expect(w.totals.OVERTIME).toBeCloseTo(30960, 2);
    expect(w.hours.NIGHT).toBeCloseTo(21, 6);
    expect(w.totals.NIGHT).toBeCloseTo(108360, 2);
    expect(w.totals.HOLIDAY).toBeCloseTo(85140, 2);
    expect(w.totals.PAID_HOLIDAY).toBeCloseTo(56760, 2);
    expect(w.totals.WEEKLY_REST).toBeCloseTo(170280, 2);
    expect(w.gross).toBeCloseTo(1473180, 2);
  });
});

describe("Scenario C: weekend-only worker under 15 hours", () => {
  const weekend = worker({
    restWeekday: 1,
    contract: { 0: { start: "12:00", end: "17:30", breakMinutes: 30 }, 6: { start: "12:00", end: "17:30", breakMinutes: 30 } },
  });
  const shifts = datesOf([0, 6]).map((d) => (d === "2026-10-11"
    ? shift(d, "12:00", "23:30", [{ start: "14:30", end: "15:00" }])
    : shift(d, "12:00", "17:30", [{ start: "14:30", end: "15:00" }])));
  it("5+: 513,420; premiums apply but no rest pay or holiday treatment", () => {
    const r = calculateMonth({ config: withOverrides(OFFICIAL_5PLUS, { "2026-10-03": "holiday" }), workers: [weekend], shifts, year: 2026, month: 10 });
    const w = r.workers[0];
    expect(w.hours.BASE).toBeCloseTo(40, 6);
    expect(w.totals.OVERTIME).toBeCloseTo(92880, 2);
    expect(w.totals.NIGHT).toBeCloseTo(7740, 2);
    expect(w.totals.HOLIDAY).toBe(0);
    expect(w.totals.PAID_HOLIDAY).toBe(0);
    expect(w.totals.WEEKLY_REST).toBe(0);
    expect(w.gross).toBeCloseTo(513420, 2);
  });
});

describe("Scenario D: Labor Day, Friday 1 May 2026", () => {
  const fri = { start: "11:00", end: "17:30", breakMinutes: 30 };
  const scheduled = worker({ contract: { 1: fri, 2: fri, 3: fri, 4: fri, 5: fri } });
  const unscheduled = worker({ contract: { 1: fri, 2: fri, 3: fri, 4: fri } });
  const laborDayShift = shift("2026-05-01", "11:00", "17:30", [{ start: "14:00", end: "14:30" }]);
  const sumOn = (config: Config, w: Worker, shifts: Shift[]) =>
    calculateMonth({ config, workers: [w], shifts, year: 2026, month: 5 }).workers[0].lines
      .filter((l) => l.date === "2026-05-01").reduce((n, l) => n + l.amount, 0);

  it.each([
    ["scheduled, rests", scheduled, [], 61920, 61920],
    ["scheduled, works", scheduled, [laborDayShift], 123840, 154800],
    ["not scheduled, rests", unscheduled, [], 0, 0],
    ["not scheduled, called in", unscheduled, [laborDayShift], 61920, 92880],
  ])("%s", (_name, w, shifts, under5, plus5) => {
    expect(sumOn(OFFICIAL_UNDER5, w, shifts)).toBeCloseTo(under5, 2);
    expect(sumOn(OFFICIAL_5PLUS, w, shifts)).toBeCloseTo(plus5, 2);
  });
});

describe("Scenario E: full-time hourly worker, Mon-Fri 09:00-18:00", () => {
  const day = { start: "09:00", end: "18:00", breakMinutes: 60 };
  const full = worker({ contract: { 1: day, 2: day, 3: day, 4: day, 5: day } });
  const shifts = datesOf([1, 2, 3, 4, 5]).map((d) => shift(d, "09:00", "18:00", [{ start: "12:00", end: "13:00" }]));
  it("5+: 1,981,440 for a four-week month", () => {
    const r = calculateMonth({ config: withOverrides(OFFICIAL_5PLUS, {}), workers: [full], shifts, year: 2026, month: 10 });
    const w = r.workers[0];
    expect(w.hours.BASE).toBeCloseTo(160, 6);
    expect(w.totals.WEEKLY_REST).toBeCloseTo(32 * R, 2);
    expect(w.gross).toBeCloseTo(1981440, 2);
    expect(r.totalGross).toBeCloseTo(1981440, 2);
  });
});

describe("warnings and orphans", () => {
  it("flags an uncontracted worker under a contract-reading config, a low wage, and orphan shifts", () => {
    const bare = worker({ hourlyWage: 9000 });
    const r = calculateMonth({
      config: OFFICIAL_5PLUS, workers: [bare],
      shifts: [shift("2026-10-05", "10:00", "12:00"), { ...shift("2026-10-06", "10:00", "12:00"), workerId: "ghost" }],
      year: 2026, month: 10,
    });
    expect(r.workers[0].warnings.some((w) => w.includes("계약"))).toBe(true);
    expect(r.workers[0].warnings.some((w) => w.includes("최저"))).toBe(true);
    const unknown = r.workers.find((w) => w.workerId === "__unknown__");
    expect(unknown?.warnings[0]).toContain("1");
  });
  it("does not flag an uncontracted worker under the legacy-style config", () => {
    const legacyLike = cloneConfig(OFFICIAL_UNDER5);
    legacyLike.rules = [legacyLike.rules[0]];
    const r = calculateMonth({ config: legacyLike, workers: [worker({})], shifts: [shift("2026-10-05", "10:00", "12:00")], year: 2026, month: 10 });
    expect(r.workers[0].warnings).toEqual([]);
  });
});
