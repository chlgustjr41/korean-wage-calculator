import { DAY, toMinutes } from "./time";
import type { ContractDay, Worker } from "./types";

export interface WorkerContext {
  worker: Worker;
  contractedMinutesByWeekday: number[];
  contractedWeeklyMinutes: number;
  uncontracted: boolean;
}

export function contractMinutes(day: ContractDay | null | undefined): number {
  if (!day) return 0;
  const s = toMinutes(day.start);
  let e = toMinutes(day.end);
  if (e <= s) e += DAY;
  return Math.max(0, e - s - day.breakMinutes);
}

export function buildWorkerContext(worker: Worker): WorkerContext {
  const byWeekday = [0, 1, 2, 3, 4, 5, 6].map((wd) => contractMinutes(worker.contract[wd]));
  const weekly = byWeekday.reduce((a, b) => a + b, 0);
  return {
    worker,
    contractedMinutesByWeekday: byWeekday,
    contractedWeeklyMinutes: weekly,
    uncontracted: byWeekday.every((m) => m === 0),
  };
}

export function isEmployedOn(worker: Pick<Worker, "startDate" | "endDate">, date: string): boolean {
  if (worker.startDate && date < worker.startDate) return false;
  if (worker.endDate && date > worker.endDate) return false;
  return true;
}
