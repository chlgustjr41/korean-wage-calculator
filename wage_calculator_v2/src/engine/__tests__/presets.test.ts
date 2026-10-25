import { describe, expect, it } from "vitest";
import { BUILTIN_CONFIGS, OFFICIAL_5PLUS, OFFICIAL_UNDER5, builtinRules, findBuiltinConfig } from "../presets";
import holidays from "../../../presets/holidays/2026.json";

describe("built-in presets", () => {
  it("exposes two non-editable configs with the rule lists from the spec", () => {
    expect(BUILTIN_CONFIGS.map((c) => c.id)).toEqual(["builtin:official-5plus", "builtin:official-under5"]);
    expect(OFFICIAL_5PLUS.builtin).toBe(true);
    expect(OFFICIAL_5PLUS.rules.map((r) => r.category)).toEqual([
      "BASE", "OVERTIME", "OVERTIME", "NIGHT", "HOLIDAY", "HOLIDAY", "HOLIDAY", "HOLIDAY", "WEEKLY_REST", "PAID_HOLIDAY", "PAID_HOLIDAY",
    ]);
    expect(OFFICIAL_UNDER5.rules.map((r) => r.category)).toEqual(["BASE", "WEEKLY_REST", "PAID_HOLIDAY"]);
    expect(OFFICIAL_5PLUS.week.hourLimitWarning).toBe(52);
    expect(OFFICIAL_UNDER5.week.hourLimitWarning).toBeNull();
  });
  it("loads the 2026 holidays into both calendars", () => {
    expect(OFFICIAL_5PLUS.calendar.overrides["2026-05-01"]).toBe("laborday");
    expect(OFFICIAL_UNDER5.calendar.overrides["2026-10-09"]).toBe("holiday");
    expect(Object.keys(holidays.days)).toHaveLength(22);
  });
  it("marks every rule as builtin and dedupes shared rules in builtinRules()", () => {
    for (const c of BUILTIN_CONFIGS) for (const r of c.rules) expect(r.builtin).toBe(true);
    const ids = builtinRules().map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain("builtin:base");
    expect(findBuiltinConfig("builtin:official-under5")?.name).toBe("공식 규정 (5인 미만)");
    expect(findBuiltinConfig("nope")).toBeUndefined();
  });
});
