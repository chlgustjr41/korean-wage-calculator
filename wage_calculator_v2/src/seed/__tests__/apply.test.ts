import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/data/firebase", () => ({ LOCAL_MODE: true, db: {} }));
vi.mock("firebase/database", () => ({ get: vi.fn(), set: vi.fn(), remove: vi.fn(), ref: vi.fn() }));

import { listConfigs, listShifts, listWorkers, writeWorker } from "@/data/repo";
import { clearSeedData, loadExamplesOnly, loadLegacyAndExamples } from "../apply";

function installLocalStorageStub() {
  const data = new Map<string, string>();
  (globalThis as unknown as { localStorage: unknown }).localStorage = {
    getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
    setItem: (k: string, v: string) => void data.set(k, String(v)),
    removeItem: (k: string) => void data.delete(k),
    clear: () => data.clear(),
  };
}

const legacyJson = {
  basicInfo: { holidayAllowanceMinimumWorkTime: 15, lateNightWorkMultiplier: 1.5, minimumWage: 10320, weeklyWorkingDays: 5 },
  workersInfo: { workers: [{ name: "테스트", wage: 10320, weeklyHours: ["20:00", "", "", "", "", ""], dayNightHours: ["19:00", "01:00"] }] },
};

describe("seed apply", () => {
  beforeEach(() => installLocalStorageStub());

  it("loads, then clears only seed- records", async () => {
    await writeWorker("local", {
      id: "keep-me", name: "내 직원", hourlyWage: 10320, startDate: null, endDate: null, restWeekday: null, contract: {}, active: true,
    });
    const warnings = await loadLegacyAndExamples("local", legacyJson);
    expect(warnings).toEqual([]);
    expect((await listWorkers("local")).length).toBe(1 + 1 + 3);
    expect((await listConfigs("local")).map((c) => c.id)).toEqual(["seed-legacy-config"]);
    expect((await listShifts("local", ["2026-07", "2026-08", "2026-10"])).length).toBeGreaterThan(30);

    const removed = await clearSeedData("local");
    expect(removed).toBeGreaterThan(30);
    expect((await listWorkers("local")).map((w) => w.id)).toEqual(["keep-me"]);
    expect(await listConfigs("local")).toEqual([]);
    expect(await listShifts("local", ["2026-07", "2026-08", "2026-09", "2026-10"])).toEqual([]);
  });

  it("is idempotent: loading twice overwrites rather than duplicates", async () => {
    await loadExamplesOnly("local");
    const first = (await listShifts("local", ["2026-09", "2026-10"])).length;
    await loadExamplesOnly("local");
    expect((await listShifts("local", ["2026-09", "2026-10"])).length).toBe(first);
  });
});
