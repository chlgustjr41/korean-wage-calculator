import { get, ref, remove, set } from "firebase/database";
import type { Config, Rule, Shift, Worker } from "@/engine";
import { db } from "./firebase";
import { clean, normalizeConfig, normalizeRule, normalizeShift, normalizeWorker } from "./normalize";
import { monthKeyOf, paths } from "./paths";

export interface Settings {
  activeConfigId: string | null;
}

async function readMap<T>(path: string, normalize: (raw: unknown) => T): Promise<T[]> {
  const snap = await get(ref(db, path));
  if (!snap.exists()) return [];
  const val = snap.val() as Record<string, unknown>;
  return Object.values(val).filter(Boolean).map(normalize);
}

export async function readSettings(uid: string): Promise<Settings> {
  const snap = await get(ref(db, paths.settings(uid)));
  return snap.exists() ? { activeConfigId: snap.val().activeConfigId ?? null } : { activeConfigId: null };
}

export async function writeSettings(uid: string, settings: Settings): Promise<void> {
  await set(ref(db, paths.settings(uid)), clean(settings));
}

export const listConfigs = (uid: string) => readMap(paths.configs(uid), normalizeConfig);
export const writeConfig = (uid: string, config: Config) => set(ref(db, paths.config(uid, config.id)), clean(config));
export const deleteConfig = (uid: string, id: string) => remove(ref(db, paths.config(uid, id)));

export const listRules = (uid: string) => readMap(paths.rules(uid), normalizeRule);
export const writeRule = (uid: string, rule: Rule) => set(ref(db, paths.rule(uid, rule.id)), clean(rule));
export const deleteRule = (uid: string, id: string) => remove(ref(db, paths.rule(uid, id)));

export const listWorkers = (uid: string) => readMap(paths.workers(uid), normalizeWorker);
export const writeWorker = (uid: string, worker: Worker) => set(ref(db, paths.worker(uid, worker.id)), clean(worker));
export const deleteWorker = (uid: string, id: string) => remove(ref(db, paths.worker(uid, id)));

export async function listShifts(uid: string, months: string[]): Promise<Shift[]> {
  const perMonth = await Promise.all(months.map((ym) => readMap(paths.shiftsMonth(uid, ym), normalizeShift)));
  return perMonth.flat();
}
export const writeShift = (uid: string, shift: Shift) =>
  set(ref(db, paths.shift(uid, monthKeyOf(shift.date), shift.id)), clean(shift));
export const deleteShift = (uid: string, shift: Pick<Shift, "id" | "date">) =>
  remove(ref(db, paths.shift(uid, monthKeyOf(shift.date), shift.id)));
