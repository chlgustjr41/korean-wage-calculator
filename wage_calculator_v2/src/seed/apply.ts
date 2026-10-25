// Writes the test data into the current store (local mode) and removes it again. Everything it owns has an id starting with "seed-".
import { deleteConfig, deleteWorker, listConfigs, listWorkers, readSettings, writeConfig, writeSettings, writeShift, writeWorker } from "@/data/repo";
import { paths } from "@/data/paths";
import { store } from "@/data/store";
import type { Config, Shift, Worker } from "@/engine";
import { buildExamples } from "./examples";
import { SEED_PREFIX, importLegacyExport } from "./legacyImport";

export const LEGACY_YEAR = 2026;
export const LEGACY_MONTH = 8;

interface Bundle {
  workers: Worker[];
  shifts: Shift[];
  config?: Config;
}

async function writeBundle(uid: string, bundle: Bundle): Promise<void> {
  if (bundle.config) await writeConfig(uid, bundle.config);
  for (const w of bundle.workers) await writeWorker(uid, w);
  for (const s of bundle.shifts) await writeShift(uid, s);
}

/** Imports an old-app export (August 2026) and the examples. Returns the import warnings. */
export async function loadLegacyAndExamples(uid: string, legacyJson: unknown): Promise<string[]> {
  const legacy = importLegacyExport(legacyJson, { year: LEGACY_YEAR, month: LEGACY_MONTH });
  await removeSeedShifts(uid);
  await writeBundle(uid, legacy);
  await writeBundle(uid, buildExamples());
  return legacy.warnings;
}

export async function loadExamplesOnly(uid: string): Promise<void> {
  await removeSeedShifts(uid, "seed-example-");
  await writeBundle(uid, buildExamples());
}

/** Removes seed shifts so a reload cannot leave shifts from an earlier, differently shaped import behind. */
async function removeSeedShifts(uid: string, prefix: string = SEED_PREFIX): Promise<number> {
  let removed = 0;
  const root = await store.get(paths.shiftsRoot(uid));
  if (root && typeof root === "object") {
    for (const [ym, month] of Object.entries(root as Record<string, unknown>)) {
      if (!month || typeof month !== "object") continue;
      for (const id of Object.keys(month as Record<string, unknown>)) {
        if (id.startsWith(prefix)) {
          await store.remove(paths.shift(uid, ym, id));
          removed++;
        }
      }
    }
  }
  return removed;
}

/** Deletes every worker, shift and config whose id starts with "seed-". Returns how many records were removed. */
export async function clearSeedData(uid: string): Promise<number> {
  let removed = 0;
  for (const w of await listWorkers(uid)) {
    if (w.id.startsWith(SEED_PREFIX)) {
      await deleteWorker(uid, w.id);
      removed++;
    }
  }
  removed += await removeSeedShifts(uid);
  for (const c of await listConfigs(uid)) {
    if (c.id.startsWith(SEED_PREFIX)) {
      await deleteConfig(uid, c.id);
      removed++;
    }
  }
  const settings = await readSettings(uid);
  if (settings.activeConfigId?.startsWith(SEED_PREFIX)) await writeSettings(uid, { activeConfigId: null });
  return removed;
}
