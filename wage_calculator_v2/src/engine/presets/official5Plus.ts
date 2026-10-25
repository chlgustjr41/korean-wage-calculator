import holidays from "../../../presets/holidays/2026.json";
import type { Config, DayType, PaidHolidayRule, Rule, SegmentRule, WeeklyRestRule } from "../types";

export const HOLIDAY_OVERRIDES_2026: Record<string, DayType> = holidays.days as Record<string, DayType>;

export const BASE_RULE: SegmentRule = {
  id: "builtin:base", name: "기본 시급", builtin: true,
  description: "모든 근무시간을 직원 시급의 1배로 지급합니다.",
  category: "BASE", conditions: [], effect: { mode: "multiplier", value: 1, rateBase: "workerWage" },
};

export const OVERTIME_DAILY_RULE: SegmentRule = {
  id: "builtin:overtime-daily", name: "연장 (일 소정근로 초과)", builtin: true,
  description: "그날 계약된 근무시간을 넘긴 시간을 1.5배로 지급합니다 (기간제법 제6조③).",
  category: "OVERTIME", conditions: [{ kind: "beyondContractDaily" }],
  effect: { mode: "multiplier", value: 1.5, rateBase: "workerWage" },
};

export const OVERTIME_WEEKLY_RULE: SegmentRule = {
  id: "builtin:overtime-weekly", name: "연장 (주 소정근로 초과)", builtin: true,
  description: "그 주 계약된 근무시간을 넘긴 시간을 1.5배로 지급합니다.",
  category: "OVERTIME", conditions: [{ kind: "beyondContractWeekly" }],
  effect: { mode: "multiplier", value: 1.5, rateBase: "workerWage" },
};

export const NIGHT_RULE: SegmentRule = {
  id: "builtin:night", name: "야간 (22시~06시)", builtin: true,
  description: "22시부터 06시 사이 근무에 시급의 0.5배를 더합니다. 다른 가산과 중복됩니다 (근로기준법 제56조③).",
  category: "NIGHT", conditions: [{ kind: "timeOfDay", from: "22:00", to: "06:00" }],
  effect: { mode: "addon", value: 0.5, rateBase: "workerWage" },
};

export const HOLIDAY_WITHIN8_RULE: SegmentRule = {
  id: "builtin:holiday-within8", name: "휴일근로 8시간 이내", builtin: true,
  description: "공휴일·주휴일 근무 8시간까지 1.5배. 주 소정근로 15시간 미만은 제외 (근로기준법 제18조③).",
  category: "HOLIDAY",
  conditions: [{ kind: "dayType", in: ["holiday", "restday"] }, { kind: "weeklyContractedHours", op: ">=", hours: 15 }, { kind: "withinHoursDaily", hours: 8 }],
  effect: { mode: "multiplier", value: 1.5, rateBase: "workerWage" },
};

export const HOLIDAY_BEYOND8_RULE: SegmentRule = {
  id: "builtin:holiday-beyond8", name: "휴일근로 8시간 초과", builtin: true,
  description: "공휴일·주휴일 근무 8시간을 넘긴 시간은 2배. 주 소정근로 15시간 미만은 제외.",
  category: "HOLIDAY",
  conditions: [{ kind: "dayType", in: ["holiday", "restday"] }, { kind: "weeklyContractedHours", op: ">=", hours: 15 }, { kind: "beyondHoursDaily", hours: 8 }],
  effect: { mode: "multiplier", value: 2, rateBase: "workerWage" },
};

export const LABORDAY_WITHIN8_RULE: SegmentRule = {
  id: "builtin:laborday-within8", name: "노동절 근로 8시간 이내", builtin: true,
  description: "5월 1일 근무 8시간까지 1.5배. 소정근로시간과 관계없이 적용됩니다.",
  category: "HOLIDAY",
  conditions: [{ kind: "dayType", in: ["laborday"] }, { kind: "withinHoursDaily", hours: 8 }],
  effect: { mode: "multiplier", value: 1.5, rateBase: "workerWage" },
};

export const LABORDAY_BEYOND8_RULE: SegmentRule = {
  id: "builtin:laborday-beyond8", name: "노동절 근로 8시간 초과", builtin: true,
  description: "5월 1일 근무 8시간을 넘긴 시간은 2배.",
  category: "HOLIDAY",
  conditions: [{ kind: "dayType", in: ["laborday"] }, { kind: "beyondHoursDaily", hours: 8 }],
  effect: { mode: "multiplier", value: 2, rateBase: "workerWage" },
};

export const WEEKLY_REST_LEGAL_RULE: WeeklyRestRule = {
  id: "builtin:weekly-rest", name: "주휴수당 (법정)", builtin: true,
  description: "주 소정근로 15시간 이상, 개근, 주휴일까지 재직 시 min(주 소정근로, 40) ÷ 40 × 8시간을 지급합니다.",
  category: "WEEKLY_REST", basis: "contracted", minWeeklyHours: 15, requireAttendance: true,
  requireEmployedThroughRestDay: true, capHours: 40, divisor: 40, unitHours: 8, rateBase: "workerWage", multiplier: 1,
};

export const PAID_PUBLIC_HOLIDAY_RULE: PaidHolidayRule = {
  id: "builtin:paid-public-holiday", name: "공휴일 유급휴일", builtin: true,
  description: "소정근로일에 걸린 공휴일·대체공휴일은 쉬어도 그날 계약시간만큼 지급합니다. 주 15시간 이상만 해당 (근로기준법 제55조②).",
  category: "PAID_HOLIDAY", dayTypes: ["holiday"], requireScheduledDay: true, minWeeklyContractedHours: 15,
  hoursBasis: "contractedThatDay", fixedHours: null, rateBase: "workerWage", multiplier: 1,
};

export const PAID_LABORDAY_RULE: PaidHolidayRule = {
  id: "builtin:paid-laborday", name: "노동절 유급휴일", builtin: true,
  description: "5월 1일이 소정근로일이면 쉬어도 그날 계약시간만큼 지급합니다. 사업장 규모와 소정근로시간에 관계없이 적용됩니다.",
  category: "PAID_HOLIDAY", dayTypes: ["laborday"], requireScheduledDay: true, minWeeklyContractedHours: null,
  hoursBasis: "contractedThatDay", fixedHours: null, rateBase: "workerWage", multiplier: 1,
};

const RULES_5PLUS: Rule[] = [
  BASE_RULE, OVERTIME_DAILY_RULE, OVERTIME_WEEKLY_RULE, NIGHT_RULE,
  HOLIDAY_WITHIN8_RULE, HOLIDAY_BEYOND8_RULE, LABORDAY_WITHIN8_RULE, LABORDAY_BEYOND8_RULE,
  WEEKLY_REST_LEGAL_RULE, PAID_PUBLIC_HOLIDAY_RULE, PAID_LABORDAY_RULE,
];

export const OFFICIAL_5PLUS: Config = {
  id: "builtin:official-5plus",
  name: "공식 규정 (5인 이상)",
  description: "상시근로자 5인 이상 사업장에 적용되는 근로기준법·기간제법 규정. 2026년 최저시급 10,320원.",
  builtin: true,
  schemaVersion: 1,
  minimumWage: 10320,
  week: { mode: "weekday", startWeekday: 1, startDayOfMonth: 1, remainder: "separate", monthAttribution: "weekEnd", hourLimitWarning: 52 },
  calendar: { weekendWeekdays: [0, 6], overrides: { ...HOLIDAY_OVERRIDES_2026 }, customTypes: [] },
  rules: RULES_5PLUS,
};
