import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { parseConfigFile, serializeConfig } from "../schema";
import { OFFICIAL_5PLUS } from "../presets";
import { calculateMonth } from "../calculate";
import type { Shift, Worker } from "../types";

const legacyPath = path.resolve(__dirname, "../../../presets/legacy-calculator.config.json");

describe("schema", () => {
  it("round-trips a built-in config through export and import", () => {
    const text = serializeConfig(OFFICIAL_5PLUS);
    const parsed = JSON.parse(text);
    expect(parsed.format).toBe("wage-calculator-v2/config");
    const result = parseConfigFile(text);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.config.rules).toEqual(OFFICIAL_5PLUS.rules);
    expect(result.config.builtin).toBe(true); // the caller resets id and builtin on import
  });
  it("lists failing paths for a bad file", () => {
    const text = serializeConfig(OFFICIAL_5PLUS).replace('"kind":"timeOfDay"', '"kind":"timeOfNight"').replace('"kind": "timeOfDay"', '"kind": "timeOfNight"');
    const result = parseConfigFile(text);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.join("\n")).toMatch(/rules\.3\.conditions\.0/);
  });
  it("rejects a file that is not JSON or not the right format", () => {
    expect(parseConfigFile("not json").ok).toBe(false);
    expect(parseConfigFile(JSON.stringify({ format: "other", schemaVersion: 1, config: {} })).ok).toBe(false);
  });
  it("the shipped legacy preset validates and reproduces the old calculator", () => {
    const result = parseConfigFile(readFileSync(legacyPath, "utf8"));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const worker: Worker = { id: "w", name: "W", hourlyWage: 11000, startDate: null, endDate: null, restWeekday: null, contract: {}, active: true };
    const shifts: Shift[] = ["2026-10-05", "2026-10-06", "2026-10-07", "2026-10-08", "2026-10-09"].map((date) => ({
      id: date, workerId: "w", date, start: "14:00", end: "23:00", breaks: [], kind: "work",
    }));
    const r = calculateMonth({ config: result.config, workers: [worker], shifts, year: 2026, month: 10 });
    const w = r.workers[0];
    // old app: 40 day hours x 11,000 + 5 night hours x 10,320 x 1.5 + (45 / 5) rest hours x 10,320
    expect(w.totals.BASE).toBeCloseTo(440000, 2);
    expect(w.totals.NIGHT).toBeCloseTo(77400, 2);
    expect(w.totals.WEEKLY_REST).toBeCloseTo(92880, 2);
    expect(w.gross).toBeCloseTo(610280, 2);
    expect(w.warnings).toEqual([]);
  });
});
