import type { Config, Rule, Shift, Worker } from "@/engine";
import { clean, normalizeConfig, normalizeRule, normalizeShift, normalizeWorker } from "./normalize";
import { monthKeyOf, paths } from "./paths";
import { store } from "./store";

export interface Settings {
  activeConfigId: string | null;
}

async function readMap<T>(path: string, normalize: (raw: unknown) => T): Promise<T[]> {
  const val = await store.get(path);
  if (val === null || typeof val !== "object") return [];
  return Object.values(val as Record<string, unknown>).filter(Boolean).map(normalize);
}

export async function readSettings(uid: string): Promise<Settings> {
  const val = (await store.get(paths.settings(uid))) as { activeConfigId?: string | null } | null;
  return { activeConfigId: val?.activeConfigId ?? null };
}

export async function writeSettings(uid: string, settings: Settings): Promise<void> {
  await store.set(paths.settings(uid), clean(settings));
}

export const listConfigs = (uid: string) => readMap(paths.configs(uid), normalizeConfig);
export const writeConfig = (uid: string, config: Config) => store.set(paths.config(uid, config.id), clean(config));
export const deleteConfig = (uid: string, id: string) => store.remove(paths.config(uid, id));

export const listRules = (uid: string) => readMap(paths.rules(uid), normalizeRule);
export const writeRule = (uid: string, rule: Rule) => store.set(paths.rule(uid, rule.id), clean(rule));
export const deleteRule = (uid: string, id: string) => store.remove(paths.rule(uid, id));

export const listWorkers = (uid: string) => readMap(paths.workers(uid), normalizeWorker);
export const writeWorker = (uid: string, worker: Worker) => store.set(paths.worker(uid, worker.id), clean(worker));
export const deleteWorker = (uid: string, id: string) => store.remove(paths.worker(uid, id));

export async function listShifts(uid: string, months: string[]): Promise<Shift[]> {
  const perMonth = await Promise.all(months.map((ym) => readMap(paths.shiftsMonth(uid, ym), normalizeShift)));
  return perMonth.flat();
}
export const writeShift = (uid: string, shift: Shift) =>
  store.set(paths.shift(uid, monthKeyOf(shift.date), shift.id), clean(shift));
export const deleteShift = (uid: string, shift: Pick<Shift, "id" | "date">) =>
  store.remove(paths.shift(uid, monthKeyOf(shift.date), shift.id));
