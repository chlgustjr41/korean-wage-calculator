import { describe, expect, it } from "vitest";
import { OFFICIAL_5PLUS, OFFICIAL_UNDER5, calculateMonth, cloneConfig, paidMinutes, toMinutes } from "../../engine";
import { buildExamples } from "../examples";
import { legacyPay, parseHHMM } from "../legacyFormula";
import { importLegacyExport } from "../legacyImport";

// Made-up two-worker export; none of this is real data.
const BASIC = { holidayAllowanceMinimumWorkTime: 15, lateNightWorkMultiplier: 1.5, minimumWage: 10320, weeklyWorkingDays: 5 };

const fixture = {
  basicInfo: BASIC,
  workersInfo: {
    workers: [
      // total 4065 min, night 480 -> day 3585 = 59:45
      { name: "테스트 갑", wage: 11000, weeklyHours: ["20:00", "10:30", "32:15", "", "05:00", ""], dayNightHours: ["59:45", "08:00"] },
      // total 2759 min, no night
      { name: "테스트 을", wage: 10320, weeklyHours: ["", "16:00", "15:00", "14:59", "", ""], dayNightHours: ["45:59", ""] },
    ],
  },
};

const clockEnd = (s: { start: string; end: string }) => {
  const st = toMinutes(s.start);
  let en = toMinutes(s.end);
  if (en <= st) en += 1440;
  return { st, en };
};

describe("legacyFormula", () => {
  it("parses HH:MM including hours above 24 and blanks", () => {
    expect(parseHHMM("")).toBe(0);
    expect(parseHHMM("00:05")).toBe(5);
    expect(parseHHMM("142:40")).toBe(8560);
  });

  it("matches hand calculation", () => {
    const [a, b] = fixture.workersInfo.workers;
    const pa = legacyPay(a, BASIC);
    expect(pa.base).toBeCloseTo(59.75 * 11000, 6); // 657,250
    expect(pa.night).toBeCloseTo(8 * 10320 * 1.5, 6); // 123,840
    expect(pa.weeklyRestHours).toBeCloseTo(4 + 6.45, 9); // only the 20h and 32:15 weeks reach 15h
    expect(pa.weeklyRest).toBeCloseTo(10.45 * 10320, 6); // 107,844
    expect(pa.total).toBeCloseTo(657250 + 123840 + 107844, 6);

    const pb = legacyPay(b, BASIC);
    expect(pb.base).toBeCloseTo(2759 * 172, 6); // 10320 / 60 = 172 per minute
    expect(pb.night).toBe(0);
    expect(pb.weeklyRestHours).toBeCloseTo(3.2 + 3, 9); // 14:59 is below the 15h threshold
    expect(pb.total).toBeCloseTo(2759 * 172 + 6.2 * 10320, 6);
  });
});

describe("importLegacyExport", () => {
  const result = importLegacyExport(fixture, { year: 2026, month: 8 });

  it("builds the legacy config from the basic info", () => {
    expect(result.config.id).toBe("seed-legacy-config");
    expect(result.config.builtin).toBe(false);
    expect(result.config.minimumWage).toBe(10320);
    expect(result.warnings).toEqual([]);
  });

  it("preserves weekly and night minutes exactly", () => {
    expect(importLegacyExport(fixture, { year: 2026, month: 8 }).shifts).toEqual(result.shifts); // deterministic

    const expectations = [
      { id: "seed-legacy-0", weeks: [1200, 630, 1935, 0, 300, 0], night: 480 },
      { id: "seed-legacy-1", weeks: [0, 960, 900, 899, 0, 0], night: 0 },
    ];
    for (const exp of expectations) {
      const mine = result.shifts.filter((s) => s.workerId === exp.id);
      const weekStarts = ["2026-07-27", "2026-08-03", "2026-08-10", "2026-08-17", "2026-08-24", "2026-08-31"];
      let night = 0;
      exp.weeks.forEach((expected, i) => {
        const lo = weekStarts[i];
        const hi = new Date(Date.UTC(2026, 6, 27 + i * 7 + 6)).toISOString().slice(0, 10);
        const ws = mine.filter((s) => s.date >= lo && s.date <= hi);
        expect(ws.reduce((n, s) => n + paidMinutes(s), 0)).toBe(expected);
      });
      for (const s of mine) {
        const { st, en } = clockEnd(s);
        // minutes after 22:00 on the shift's own day; none of these shifts start inside the night window
        night += Math.max(0, en - Math.max(st, 1320));
      }
      expect(night).toBe(exp.night);
    }
  });

  it("uses deterministic ids and the lower-median contract", () => {
    expect(result.workers.map((w) => w.id)).toEqual(["seed-legacy-0", "seed-legacy-1"]);
    expect(result.shifts.every((s) => s.id.startsWith("seed-legacy-"))).toBe(true);
    // worker 0 worked weeks of 1200, 630, 1935, 300 min: lower median is 630 -> 2 days (Mon, Thu)
    const c0 = result.workers[0].contract;
    expect(Object.keys(c0).sort()).toEqual(["1", "4"]);
    expect(c0[1]).toEqual({ start: "10:00", end: "15:15", breakMinutes: 0 });
    expect(c0[4]).toEqual({ start: "10:00", end: "15:15", breakMinutes: 0 });
    expect(result.workers[0].restWeekday).toBe(0);
  });

  it("rejects malformed input with a clear error", () => {
    expect(() => importLegacyExport({ basicInfo: {} }, { year: 2026, month: 8 })).toThrow(/형식/);
    expect(() => importLegacyExport(null, { year: 2026, month: 8 })).toThrow(/형식/);
  });

  it("warns on inconsistent totals and on weeks outside the month, without naming anyone", () => {
    const odd = {
      basicInfo: BASIC,
      workersInfo: { workers: [{ name: "비밀이름", wage: 10320, weeklyHours: ["10:00", "", "", "", "", "08:00"], dayNightHours: ["12:00", ""] }] },
    };
    const r = importLegacyExport(odd, { year: 2026, month: 10 }); // October 2026 owns only four weeks
    expect(r.warnings.length).toBe(2);
    expect(r.warnings.join(" ")).not.toContain("비밀이름");
  });

  it("V2 with the imported config reproduces the old formula within 0.01 won", () => {
    const calc = calculateMonth({ config: result.config, workers: result.workers, shifts: result.shifts, year: 2026, month: 8 });
    result.workers.forEach((w, i) => {
      const v2 = calc.workers.find((x) => x.workerId === w.id)!;
      expect(Math.abs(v2.gross - result.legacy[i].pay.total)).toBeLessThan(0.01);
    });
  });

  it("long nights spill over into later chunks and still total exactly", () => {
    const heavy = {
      basicInfo: BASIC,
      workersInfo: { workers: [{ name: "x", wage: 10320, weeklyHours: ["20:00", "20:00"], dayNightHours: ["32:00", "08:00"] }] },
    };
    const r = importLegacyExport(heavy, { year: 2026, month: 8 });
    expect(r.warnings).toEqual([]);
    const calc = calculateMonth({ config: r.config, workers: r.workers, shifts: r.shifts, year: 2026, month: 8 });
    expect(Math.abs(calc.workers[0].gross - r.legacy[0].pay.total)).toBeLessThan(0.01);
  });
});

describe("shifts follow the derived contract", () => {
  const exportOf = (weeklyHours: string[]) => {
    const total = weeklyHours.reduce((n, h) => n + parseHHMM(h), 0);
    const day = `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
    return { basicInfo: BASIC, workersInfo: { workers: [{ name: "x", wage: 10320, weeklyHours, dayNightHours: [day, ""] }] } };
  };
  const weekdayOf = (iso: string) => new Date(`${iso}T00:00:00Z`).getUTCDay();
  const weekStarts = ["2026-07-27", "2026-08-03", "2026-08-10", "2026-08-17", "2026-08-24", "2026-08-31"];
  const inWeek = (date: string, i: number) => date >= weekStarts[i] && date < (weekStarts[i + 1] ?? "2026-09-07");

  it("puts shifts on contract weekdays; extra days appear only when a day would pass 10 hours", () => {
    // worked weeks 20h, 12h, 26h, 36h, 20h: lower median 20h -> 3 contract days (Mon, Wed, Fri)
    const r = importLegacyExport(exportOf(["20:00", "12:00", "26:00", "36:00", "20:00", ""]), { year: 2026, month: 8 });
    expect(r.warnings).toEqual([]);
    const contractDays = Object.keys(r.workers[0].contract).map(Number).sort();
    expect(contractDays).toEqual([1, 3, 5]);
    const minutes = [1200, 720, 1560, 2160, 1200];
    minutes.forEach((expected, i) => {
      const week = r.shifts.filter((s) => inWeek(s.date, i));
      const days = week.map((s) => weekdayOf(s.date));
      expect(week.reduce((n, s) => n + paidMinutes(s), 0)).toBe(expected);
      // every contract day is worked (no fake absence), and no shift is longer than 10 hours
      for (const d of contractDays) expect(days).toContain(d);
      expect(week.every((s) => paidMinutes(s) <= 600)).toBe(true);
      const needsExtra = Math.ceil(expected / 3) > 600;
      if (needsExtra) expect(days.some((d) => !contractDays.includes(d))).toBe(true);
      else expect(days.every((d) => contractDays.includes(d))).toBe(true);
    });
    expect(r.shifts.filter((s) => inWeek(s.date, 5))).toEqual([]); // a week without hours stays an absence
  });

  it("gives a weekly rest line every week under the under-5 rules when the worker is never absent", () => {
    const r = importLegacyExport(exportOf(["20:00", "16:00", "24:00", "18:00", "20:00", "20:00"]), { year: 2026, month: 8 });
    const config = cloneConfig(OFFICIAL_UNDER5);
    config.calendar.overrides = {};
    const calc = calculateMonth({ config, workers: r.workers, shifts: r.shifts, year: 2026, month: 8 });
    const w = calc.workers[0];
    expect(w.lines.filter((l) => l.category === "WEEKLY_REST").length).toBe(calc.period.weeks.length);
  });

  it("a light week produces no overtime under the 5+ rules", () => {
    const r = importLegacyExport(exportOf(["40:00", "40:00", "40:00", "16:00", "40:00", ""]), { year: 2026, month: 8 });
    const config = cloneConfig(OFFICIAL_5PLUS);
    config.calendar.overrides = {};
    const calc = calculateMonth({ config, workers: r.workers, shifts: r.shifts, year: 2026, month: 8 });
    const lines = calc.workers[0].lines;
    const lightWeek = calc.period.weeks[3];
    expect(lines.filter((l) => l.category === "OVERTIME" && l.weekId === lightWeek.id)).toEqual([]);
    expect(lines.filter((l) => l.category === "OVERTIME")).toEqual([]);
  });
});

describe("buildExamples", () => {
  const { workers, shifts } = buildExamples();

  it("creates three made-up workers", () => {
    expect(workers.map((w) => w.id)).toEqual(["seed-example-1", "seed-example-2", "seed-example-3"]);
    expect(workers.map((w) => w.name)).toEqual(["예시) 카페 월수금", "예시) 식당 저녁", "예시) 주말 단기"]);
    expect(new Set(shifts.map((s) => s.id)).size).toBe(shifts.length);
  });

  it("example 1 reproduces rulebook scenario A (879,264) under the under-5 rules", () => {
    const config = cloneConfig(OFFICIAL_UNDER5);
    config.calendar.overrides = {};
    const r = calculateMonth({ config, workers: [workers[0]], shifts: shifts.filter((s) => s.workerId === "seed-example-1"), year: 2026, month: 10 });
    expect(r.workers[0].gross).toBeCloseTo(879264, 2);
  });

  it("applies the described exceptions", () => {
    const ex2 = shifts.filter((s) => s.workerId === "seed-example-2");
    expect(ex2.some((s) => s.date === "2026-10-08")).toBe(false);
    expect(ex2.find((s) => s.date === "2026-10-17")?.end).toBe("01:00");
    expect(shifts.find((s) => s.workerId === "seed-example-3" && s.date === "2026-10-11")?.end).toBe("23:30");
  });
});
