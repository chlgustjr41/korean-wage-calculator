import type { WorkerContext } from "./contract";
import type { Segment } from "./segments";
import { DAY, toMinutes } from "./time";
import { FLOOR_RULE_ID, type Condition, type PayLine, type RateBase, type SegmentRule } from "./types";
import { weekdayOf } from "./week";

export function rateFor(base: RateBase, ctx: WorkerContext, minimumWage: number): number {
  return base === "minimumWage" ? minimumWage : ctx.worker.hourlyWage;
}

export function matchesCondition(c: Condition, seg: Segment, ctx: WorkerContext): boolean {
  switch (c.kind) {
    case "timeOfDay": {
      const from = toMinutes(c.from);
      const to = toMinutes(c.to);
      const sMod = ((seg.startMin % DAY) + DAY) % DAY;
      const eMod = sMod + seg.minutes;
      if (from === to) return false;
      if (from < to) return sMod >= from && eMod <= to;
      return sMod >= from || eMod <= to;
    }
    case "dayType":
      return c.in.includes(seg.dayType);
    case "weekday":
      return c.in.includes(weekdayOf(seg.date));
    case "beyondContractDaily":
      return !ctx.uncontracted && seg.dailyBefore >= ctx.contractedMinutesByWeekday[weekdayOf(seg.date)];
    case "beyondContractWeekly":
      return !ctx.uncontracted && seg.weeklyBefore >= ctx.contractedWeeklyMinutes;
    case "beyondHoursDaily":
      return seg.dailyBefore >= c.hours * 60;
    case "withinHoursDaily":
      return seg.dailyBefore + seg.minutes <= c.hours * 60;
    case "beyondHoursWeekly":
      return seg.weeklyBefore >= c.hours * 60;
    case "weeklyContractedHours": {
      const h = ctx.contractedWeeklyMinutes / 60;
      return c.op === ">=" ? h >= c.hours : h < c.hours;
    }
  }
}

export function matchesRule(rule: SegmentRule, seg: Segment, ctx: WorkerContext): boolean {
  return rule.conditions.every((c) => matchesCondition(c, seg, ctx));
}

export function resolveSegment(seg: Segment, rules: SegmentRule[], ctx: WorkerContext, minimumWage: number): PayLine[] {
  const hours = seg.minutes / 60;
  let winner: { rule: SegmentRule; rate: number } | null = null;
  const addons: { rule: SegmentRule; rate: number }[] = [];

  for (const rule of rules) {
    if (!matchesRule(rule, seg, ctx)) continue;
    const rate = rule.effect.value * rateFor(rule.effect.rateBase, ctx, minimumWage);
    if (rule.effect.mode === "multiplier") {
      if (!winner || rate > winner.rate) winner = { rule, rate };
    } else {
      addons.push({ rule, rate });
    }
  }

  const lines: PayLine[] = [];
  if (winner) {
    lines.push({
      category: winner.rule.category, ruleId: winner.rule.id, ruleName: winner.rule.name,
      date: seg.date, hours, ratePerHour: winner.rate, amount: hours * winner.rate,
    });
  } else {
    const rate = ctx.worker.hourlyWage;
    lines.push({ category: "BASE", ruleId: FLOOR_RULE_ID, ruleName: "기본", date: seg.date, hours, ratePerHour: rate, amount: hours * rate });
  }
  for (const a of addons) {
    lines.push({
      category: a.rule.category, ruleId: a.rule.id, ruleName: a.rule.name,
      date: seg.date, hours, ratePerHour: a.rate, amount: hours * a.rate,
    });
  }
  return lines;
}
