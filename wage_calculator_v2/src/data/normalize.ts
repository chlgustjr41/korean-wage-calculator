/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Config, ContractDay, Rule, Shift, Worker } from "@/engine";

export function normalizeRule(raw: any): Rule {
  switch (raw.category) {
    case "WEEKLY_REST":
      return { ...raw, capHours: raw.capHours ?? null };
    case "PAID_HOLIDAY":
      return {
        ...raw,
        dayTypes: raw.dayTypes ?? [],
        minWeeklyContractedHours: raw.minWeeklyContractedHours ?? null,
        fixedHours: raw.fixedHours ?? null,
      };
    default:
      return {
        ...raw,
        conditions: (raw.conditions ?? []).map((c: any) =>
          c.kind === "dayType" || c.kind === "weekday" ? { ...c, in: c.in ?? [] } : c
        ),
      };
  }
}

export function normalizeConfig(raw: any): Config {
  return {
    ...raw,
    builtin: raw.builtin ?? false,
    schemaVersion: 1,
    week: { ...raw.week, hourLimitWarning: raw.week?.hourLimitWarning ?? null },
    calendar: {
      weekendWeekdays: raw.calendar?.weekendWeekdays ?? [],
      overrides: raw.calendar?.overrides ?? {},
      customTypes: raw.calendar?.customTypes ?? [],
    },
    rules: (raw.rules ?? []).map(normalizeRule),
  };
}

export function normalizeWorker(raw: any): Worker {
  const contract: Record<number, ContractDay | null> = {};
  const source = raw.contract ?? {};
  for (const key of Object.keys(source)) {
    const day = source[key];
    if (day) contract[Number(key)] = day;
  }
  return {
    ...raw,
    startDate: raw.startDate ?? null,
    endDate: raw.endDate ?? null,
    restWeekday: raw.restWeekday ?? null,
    contract,
    active: raw.active ?? true,
  };
}

export function normalizeShift(raw: any): Shift {
  return { ...raw, breaks: raw.breaks ?? [], kind: raw.kind ?? "work" };
}

/** Firebase rejects `undefined`; a JSON round trip removes it. */
export function clean<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}
