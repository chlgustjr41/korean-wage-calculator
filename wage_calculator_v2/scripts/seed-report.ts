// Run from wage_calculator_v2:  npx vite-node scripts/seed-report.ts
// Reads seed/original-export.json (private, git-ignored) and writes seed/report.json (also git-ignored).
// Only aggregate counts go to stdout.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  OFFICIAL_5PLUS, OFFICIAL_UNDER5, buildWorkerContext, calculateMonth,
  type Config, type Shift, type Worker,
} from "../src/engine";
import { buildExamples } from "../src/seed/examples";
import { parseHHMM } from "../src/seed/legacyFormula";
import { importLegacyExport, legacyExportSchema } from "../src/seed/legacyImport";

const seedDir = (file: string) => fileURLToPath(new URL(`../seed/${file}`, import.meta.url));

const raw: unknown = JSON.parse(readFileSync(seedDir("original-export.json"), "utf8"));
const exported = legacyExportSchema.parse(raw);
const imported = importLegacyExport(raw, { year: 2026, month: 8 });

function run(config: Config, workers: Worker[], shifts: Shift[], year: number, month: number) {
  const result = calculateMonth({ config, workers, shifts, year, month });
  return new Map(result.workers.map((w) => [w.workerId, w]));
}

const summary = (r: { gross: number; totals: unknown; hours?: unknown }, withHours: boolean) =>
  withHours ? { gross: r.gross, totals: r.totals, hours: r.hours } : { gross: r.gross, totals: r.totals };

const legacyRun = run(imported.config, imported.workers, imported.shifts, 2026, 8);
const under5Run = run(OFFICIAL_UNDER5, imported.workers, imported.shifts, 2026, 8);
const plus5Run = run(OFFICIAL_5PLUS, imported.workers, imported.shifts, 2026, 8);

let matching = 0;
const workers = imported.workers.map((w, idx) => {
  const lw = exported.workersInfo.workers[idx];
  const production = imported.legacy[idx].pay;
  const v2 = legacyRun.get(w.id)!;
  if (Math.abs(v2.gross - production.total) <= 1) matching++;
  return {
    idx,
    name: w.name,
    wage: w.hourlyWage,
    contractWeeklyHours: buildWorkerContext(w).contractedWeeklyMinutes / 60,
    weekHours: lw.weeklyHours.map((h) => parseHHMM(h) / 60),
    dayHours: parseHHMM(lw.dayNightHours[0]) / 60,
    nightHours: parseHHMM(lw.dayNightHours[1]) / 60,
    production,
    v2Legacy: summary(v2, false),
    v2Under5: summary(under5Run.get(w.id)!, true),
    v2Plus5: summary(plus5Run.get(w.id)!, true),
  };
});

const ex = buildExamples();
const exUnder5 = run(OFFICIAL_UNDER5, ex.workers, ex.shifts, 2026, 10);
const exPlus5 = run(OFFICIAL_5PLUS, ex.workers, ex.shifts, 2026, 10);

const report = {
  basicInfo: exported.basicInfo,
  month: "2026-08",
  workers,
  examples: {
    month: "2026-10",
    workers: ex.workers.map((w) => ({
      name: w.name,
      under5: summary(exUnder5.get(w.id)!, true),
      plus5: summary(exPlus5.get(w.id)!, true),
    })),
  },
  warnings: imported.warnings,
};

writeFileSync(seedDir("report.json"), JSON.stringify(report, null, 2), "utf8");
console.log(`workers: ${workers.length}`);
console.log(`production == v2Legacy within 1 won: ${matching}/${workers.length}`);
console.log(`import warnings: ${imported.warnings.length}`);
console.log("wrote seed/report.json");
