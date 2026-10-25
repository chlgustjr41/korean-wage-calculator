import type { Condition, Rule, RuleCategory, SegmentRule } from "@/engine";
import { newId } from "@/lib/ids";

export function defaultCondition(kind: Condition["kind"]): Condition {
  switch (kind) {
    case "timeOfDay": return { kind, from: "22:00", to: "06:00" };
    case "dayType": return { kind, in: ["holiday"] };
    case "weekday": return { kind, in: [0] };
    case "beyondContractDaily": return { kind };
    case "beyondContractWeekly": return { kind };
    case "beyondHoursDaily": return { kind, hours: 8 };
    case "withinHoursDaily": return { kind, hours: 8 };
    case "beyondHoursWeekly": return { kind, hours: 40 };
    case "weeklyContractedHours": return { kind, op: ">=", hours: 15 };
  }
}

export const CONDITION_KINDS: { kind: Condition["kind"]; label: string }[] = [
  { kind: "timeOfDay", label: "시간대" },
  { kind: "dayType", label: "날짜 유형" },
  { kind: "weekday", label: "요일" },
  { kind: "beyondContractDaily", label: "일 소정근로 초과" },
  { kind: "beyondContractWeekly", label: "주 소정근로 초과" },
  { kind: "beyondHoursDaily", label: "하루 N시간 초과" },
  { kind: "withinHoursDaily", label: "하루 N시간 이내" },
  { kind: "beyondHoursWeekly", label: "주 N시간 초과" },
  { kind: "weeklyContractedHours", label: "주 소정근로시간 조건" },
];

const SEGMENT_DEFAULTS: Record<"BASE" | "OVERTIME" | "NIGHT" | "HOLIDAY", Pick<SegmentRule, "conditions" | "effect">> = {
  BASE: { conditions: [], effect: { mode: "multiplier", value: 1, rateBase: "workerWage" } },
  OVERTIME: { conditions: [{ kind: "beyondContractDaily" }], effect: { mode: "multiplier", value: 1.5, rateBase: "workerWage" } },
  NIGHT: { conditions: [{ kind: "timeOfDay", from: "22:00", to: "06:00" }], effect: { mode: "addon", value: 0.5, rateBase: "workerWage" } },
  HOLIDAY: { conditions: [{ kind: "dayType", in: ["holiday"] }], effect: { mode: "multiplier", value: 1.5, rateBase: "workerWage" } },
};

/** A fresh rule of the category, keeping id, name and description from `base` when given. */
export function defaultRule(category: RuleCategory, base?: Partial<Pick<Rule, "id" | "name" | "description">>): Rule {
  const common = { id: base?.id ?? newId(), name: base?.name ?? "", builtin: false, description: base?.description };
  switch (category) {
    case "WEEKLY_REST":
      return { ...common, category, basis: "contracted", minWeeklyHours: 15, requireAttendance: true, requireEmployedThroughRestDay: true, capHours: 40, divisor: 40, unitHours: 8, rateBase: "workerWage", multiplier: 1 };
    case "PAID_HOLIDAY":
      return { ...common, category, dayTypes: ["holiday"], requireScheduledDay: true, minWeeklyContractedHours: 15, hoursBasis: "contractedThatDay", fixedHours: null, rateBase: "workerWage", multiplier: 1 };
    default:
      return { ...common, category, ...SEGMENT_DEFAULTS[category] };
  }
}

export function ruleWithCategory(rule: Rule, category: RuleCategory): Rule {
  if (rule.category === category) return rule;
  const isSeg = (c: RuleCategory) => c === "BASE" || c === "OVERTIME" || c === "NIGHT" || c === "HOLIDAY";
  if (isSeg(rule.category) && isSeg(category)) {
    const seg = rule as SegmentRule;
    const old = SEGMENT_DEFAULTS[seg.category];
    // An untouched default follows the new category's default; an edited rule keeps its conditions and effect.
    const untouched = JSON.stringify([seg.conditions, seg.effect]) === JSON.stringify([old.conditions, old.effect]);
    return { ...seg, category: category as SegmentRule["category"], ...(untouched ? SEGMENT_DEFAULTS[category as SegmentRule["category"]] : {}) };
  }
  return defaultRule(category, rule);
}
