import type { Condition, CustomDayType, DayType, RateBase, Rule } from "@/engine";
import { WEEKDAY_LABELS } from "./format";

const FIXED_LABELS: Record<string, string> = {
  weekday: "평일",
  weekend: "주말",
  holiday: "공휴일",
  laborday: "노동절",
  restday: "주휴일",
};

export function dayTypeLabel(type: DayType, customTypes: CustomDayType[]): string {
  return FIXED_LABELS[type] ?? customTypes.find((c) => c.id === type)?.label ?? type;
}

export function rateLabel(base: RateBase): string {
  return base === "minimumWage" ? "최저시급" : "시급";
}

export function describeCondition(c: Condition, customTypes: CustomDayType[]): string {
  switch (c.kind) {
    case "timeOfDay":
      return `${c.from}~${c.to}`;
    case "dayType":
      return c.in.map((t) => dayTypeLabel(t, customTypes)).join("·");
    case "weekday":
      return `${c.in.map((d) => WEEKDAY_LABELS[d]).join("·")}요일`;
    case "beyondContractDaily":
      return "일 소정근로 초과";
    case "beyondContractWeekly":
      return "주 소정근로 초과";
    case "beyondHoursDaily":
      return `하루 ${c.hours}시간 초과`;
    case "withinHoursDaily":
      return `하루 ${c.hours}시간 이내`;
    case "beyondHoursWeekly":
      return `주 ${c.hours}시간 초과`;
    case "weeklyContractedHours":
      return `주 소정근로 ${c.hours}시간 ${c.op === ">=" ? "이상" : "미만"}`;
  }
}

export function describeRule(rule: Rule, customTypes: CustomDayType[] = []): string {
  switch (rule.category) {
    case "WEEKLY_REST": {
      const reqs = [
        `${rule.basis === "contracted" ? "소정근로" : "실근로"} ${rule.minWeeklyHours}시간 이상`,
        rule.requireAttendance ? "개근" : null,
        rule.requireEmployedThroughRestDay ? "주휴일까지 재직" : null,
      ].filter(Boolean).join("·");
      const capped = rule.capHours == null ? "주 시간" : `min(주 시간, ${rule.capHours})`;
      return `${reqs} → ${capped} ÷ ${rule.divisor} × ${rule.unitHours}시간 × ${rateLabel(rule.rateBase)} × ${rule.multiplier}`;
    }
    case "PAID_HOLIDAY": {
      const types = rule.dayTypes.map((t) => dayTypeLabel(t, customTypes)).join("·");
      const when = rule.requireScheduledDay ? `${types}이 소정근로일이면` : types;
      const min = rule.minWeeklyContractedHours != null ? `(주 ${rule.minWeeklyContractedHours}시간 이상)` : "";
      const hours = rule.hoursBasis === "contractedThatDay" ? "그날 계약시간" : `${rule.fixedHours ?? 0}시간`;
      return `${when}${min} ${hours} × ${rateLabel(rule.rateBase)} × ${rule.multiplier}`;
    }
    default: {
      const conds = rule.conditions.length === 0 ? "항상" : rule.conditions.map((c) => describeCondition(c, customTypes)).join(", ");
      const effect = `${rateLabel(rule.effect.rateBase)} × ${rule.effect.value}${rule.effect.mode === "addon" ? " 가산" : ""}`;
      return `${conds} → ${effect}`;
    }
  }
}

export const CATEGORY_LABELS: Record<Rule["category"], string> = {
  BASE: "기본",
  OVERTIME: "연장",
  NIGHT: "야간",
  HOLIDAY: "휴일",
  WEEKLY_REST: "주휴",
  PAID_HOLIDAY: "유급휴일",
};
