import type { Config } from "../types";
import { BASE_RULE, HOLIDAY_OVERRIDES_2026, PAID_LABORDAY_RULE, WEEKLY_REST_LEGAL_RULE } from "./official5Plus";

export const OFFICIAL_UNDER5: Config = {
  id: "builtin:official-under5",
  name: "공식 규정 (5인 미만)",
  description: "상시근로자 4인 이하 사업장. 연장·야간·휴일 가산과 공휴일 유급은 적용되지 않고, 주휴수당·노동절 유급·최저임금은 적용됩니다.",
  builtin: true,
  schemaVersion: 1,
  minimumWage: 10320,
  week: { mode: "weekday", startWeekday: 1, startDayOfMonth: 1, remainder: "separate", monthAttribution: "weekEnd", hourLimitWarning: null },
  calendar: { weekendWeekdays: [0, 6], overrides: { ...HOLIDAY_OVERRIDES_2026 }, customTypes: [] },
  rules: [BASE_RULE, WEEKLY_REST_LEGAL_RULE, PAID_LABORDAY_RULE],
};
