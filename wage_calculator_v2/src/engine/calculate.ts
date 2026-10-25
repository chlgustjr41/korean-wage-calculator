import { buildWorkerContext } from "./contract";
import { paidHolidayLines } from "./paidHoliday";
import { resolveSegment } from "./resolve";
import { buildSegments, collectSegmentOptions, isSegmentRule } from "./segments";
import {
  UNKNOWN_WORKER_ID,
  type Config, type MonthlyPayResult, type PaidHolidayRule, type PayLine, type Rule, type RuleCategory,
  type SegmentCategory, type SegmentRule, type Shift, type WeeklyRestRule, type Worker, type WorkerPayResult,
} from "./types";
import { computePeriod } from "./week";
import { weeklyRestLines } from "./weeklyRest";

export interface CalculateInput {
  config: Config;
  workers: Worker[];
  shifts: Shift[];
  year: number;
  month: number;
}

const CATEGORIES: RuleCategory[] = ["BASE", "OVERTIME", "NIGHT", "HOLIDAY", "WEEKLY_REST", "PAID_HOLIDAY"];
const SEGMENT_CATEGORIES: SegmentCategory[] = ["BASE", "OVERTIME", "NIGHT", "HOLIDAY"];

export function configReadsContract(config: Config): boolean {
  return config.rules.some((r) => {
    if (isSegmentRule(r)) {
      return r.conditions.some((c) => c.kind === "beyondContractDaily" || c.kind === "beyondContractWeekly" || c.kind === "weeklyContractedHours");
    }
    if (r.category === "WEEKLY_REST") return r.basis === "contracted" || r.requireAttendance;
    return r.requireScheduledDay;
  });
}

function emptyTotals(): Record<RuleCategory, number> {
  return Object.fromEntries(CATEGORIES.map((c) => [c, 0])) as Record<RuleCategory, number>;
}

function emptyHours(): Record<SegmentCategory, number> {
  return Object.fromEntries(SEGMENT_CATEGORIES.map((c) => [c, 0])) as Record<SegmentCategory, number>;
}

export function summarize(workerId: string, lines: PayLine[], warnings: string[]): WorkerPayResult {
  const totals = emptyTotals();
  const hours = emptyHours();
  for (const l of lines) {
    totals[l.category] += l.amount;
    if ((SEGMENT_CATEGORIES as string[]).includes(l.category)) hours[l.category as SegmentCategory] += l.hours;
  }
  const gross = CATEGORIES.reduce((n, c) => n + totals[c], 0);
  return { workerId, lines, totals, hours, gross, warnings };
}

export function calculateMonth(input: CalculateInput): MonthlyPayResult {
  const { config, workers, shifts, year, month } = input;
  const period = computePeriod(config.week, year, month);
  const segmentRules = config.rules.filter(isSegmentRule) as SegmentRule[];
  const restRules = config.rules.filter((r): r is WeeklyRestRule => r.category === "WEEKLY_REST");
  const holidayRules = config.rules.filter((r): r is PaidHolidayRule => r.category === "PAID_HOLIDAY");
  const options = collectSegmentOptions(config.rules as Rule[]);
  const readsContract = configReadsContract(config);

  const results: WorkerPayResult[] = [];
  for (const worker of workers) {
    const ctx = buildWorkerContext(worker);
    const warnings: string[] = [];
    if (worker.hourlyWage < config.minimumWage) warnings.push(`시급 ${worker.hourlyWage}원이 설정된 최저시급 ${config.minimumWage}원보다 낮습니다.`);
    if (ctx.uncontracted && readsContract) warnings.push("계약 근무시간이 없어 계약 기준 규칙(연장·주휴·유급휴일)이 적용되지 않습니다.");

    const lines: PayLine[] = [];
    const segments = buildSegments({ ctx, shifts, period, calendar: config.calendar, options });
    for (const seg of segments) lines.push(...resolveSegment(seg, segmentRules, ctx, config.minimumWage));
    for (const rule of restRules) lines.push(...weeklyRestLines(rule, ctx, period, shifts, config.minimumWage));
    lines.push(...paidHolidayLines(holidayRules, ctx, period, config.calendar, config.minimumWage));

    results.push(summarize(worker.id, lines, warnings));
  }

  const known = new Set(workers.map((w) => w.id));
  const orphans = shifts.filter((s) => !known.has(s.workerId) && s.date >= period.start && s.date <= period.end);
  if (orphans.length > 0) {
    results.push(summarize(UNKNOWN_WORKER_ID, [], [`직원 정보가 없는 근무 기록 ${orphans.length}건이 있습니다.`]));
  }

  return { period, workers: results, totalGross: results.reduce((n, r) => n + r.gross, 0) };
}
