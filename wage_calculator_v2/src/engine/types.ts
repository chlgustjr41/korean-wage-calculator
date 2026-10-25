// Domain types for the pay engine. Dates are "YYYY-MM-DD", clock times "HH:mm",
// weekdays 0 (Sunday) .. 6 (Saturday). This file holds no logic.

export type DayType = "weekday" | "weekend" | "holiday" | "laborday" | "restday" | (string & {});

export const FIXED_DAY_TYPES = ["weekday", "weekend", "holiday", "laborday", "restday"] as const;

export type RateBase = "workerWage" | "minimumWage";

export type RuleCategory = "BASE" | "OVERTIME" | "NIGHT" | "HOLIDAY" | "WEEKLY_REST" | "PAID_HOLIDAY";
export type SegmentCategory = "BASE" | "OVERTIME" | "NIGHT" | "HOLIDAY";

export interface WeekDefinition {
  mode: "weekday" | "date";
  startWeekday: number;
  startDayOfMonth: number;
  remainder: "separate" | "merge";
  monthAttribution: "weekStart" | "weekEnd" | "majority";
  hourLimitWarning: number | null;
}

export interface CustomDayType {
  id: string;
  label: string;
  color: string;
}

export interface DayCalendar {
  weekendWeekdays: number[];
  overrides: Record<string, DayType>;
  customTypes: CustomDayType[];
}

export type Condition =
  | { kind: "timeOfDay"; from: string; to: string }
  | { kind: "dayType"; in: DayType[] }
  | { kind: "weekday"; in: number[] }
  | { kind: "beyondContractDaily" }
  | { kind: "beyondContractWeekly" }
  | { kind: "beyondHoursDaily"; hours: number }
  | { kind: "withinHoursDaily"; hours: number }
  | { kind: "beyondHoursWeekly"; hours: number }
  | { kind: "weeklyContractedHours"; op: ">=" | "<"; hours: number };

export interface Effect {
  mode: "multiplier" | "addon";
  value: number;
  rateBase: RateBase;
}

export interface RuleBase {
  id: string;
  name: string;
  builtin: boolean;
  description?: string;
}

export interface SegmentRule extends RuleBase {
  category: SegmentCategory;
  conditions: Condition[];
  effect: Effect;
}

export interface WeeklyRestRule extends RuleBase {
  category: "WEEKLY_REST";
  basis: "contracted" | "actual";
  minWeeklyHours: number;
  requireAttendance: boolean;
  requireEmployedThroughRestDay: boolean;
  capHours: number | null;
  divisor: number;
  unitHours: number;
  rateBase: RateBase;
  multiplier: number;
}

export interface PaidHolidayRule extends RuleBase {
  category: "PAID_HOLIDAY";
  dayTypes: DayType[];
  requireScheduledDay: boolean;
  minWeeklyContractedHours: number | null;
  hoursBasis: "contractedThatDay" | "fixed";
  fixedHours: number | null;
  rateBase: RateBase;
  multiplier: number;
}

export type Rule = SegmentRule | WeeklyRestRule | PaidHolidayRule;

export interface Config {
  id: string;
  name: string;
  description?: string;
  builtin: boolean;
  schemaVersion: 1;
  minimumWage: number;
  week: WeekDefinition;
  calendar: DayCalendar;
  rules: Rule[];
}

export interface ContractDay {
  start: string;
  end: string;
  breakMinutes: number;
}

export interface Worker {
  id: string;
  name: string;
  hourlyWage: number;
  startDate: string | null;
  endDate: string | null;
  restWeekday: number | null;
  contract: Record<number, ContractDay | null>;
  active: boolean;
}

export interface Shift {
  id: string;
  workerId: string;
  date: string;
  start: string;
  end: string;
  breaks: { start: string; end: string }[];
  kind: "work" | "leave";
  note?: string;
}

export interface PayLine {
  category: RuleCategory;
  ruleId: string;
  ruleName: string;
  date?: string;
  weekId?: string;
  hours: number;
  ratePerHour: number;
  amount: number;
}

export interface WorkerPayResult {
  workerId: string;
  lines: PayLine[];
  totals: Record<RuleCategory, number>;
  hours: Record<SegmentCategory, number>;
  gross: number;
  warnings: string[];
}

export interface Week {
  id: string;
  start: string;
  end: string;
}

export interface PayPeriod {
  year: number;
  month: number;
  start: string;
  end: string;
  weeks: Week[];
}

export interface MonthlyPayResult {
  period: PayPeriod;
  workers: WorkerPayResult[];
  totalGross: number;
}

export const UNKNOWN_WORKER_ID = "__unknown__";
export const FLOOR_RULE_ID = "__floor__";
