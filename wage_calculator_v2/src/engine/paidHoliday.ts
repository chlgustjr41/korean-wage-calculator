import { isEmployedOn, type WorkerContext } from "./contract";
import { resolveDayType } from "./dayTypes";
import { rateFor } from "./resolve";
import type { DayCalendar, PaidHolidayRule, PayLine, PayPeriod } from "./types";
import { datesBetween, weekdayOf } from "./week";

export function paidHolidayLines(
  rules: PaidHolidayRule[],
  ctx: WorkerContext,
  period: PayPeriod,
  calendar: DayCalendar,
  minimumWage: number
): PayLine[] {
  const best = new Map<string, PayLine>();
  const weeklyHours = ctx.contractedWeeklyMinutes / 60;

  for (const date of datesBetween(period.start, period.end)) {
    const dayType = resolveDayType(calendar, ctx.worker, date);
    const contracted = ctx.contractedMinutesByWeekday[weekdayOf(date)];
    const employed = isEmployedOn(ctx.worker, date);

    for (const rule of rules) {
      if (!rule.dayTypes.includes(dayType)) continue;
      if (!employed) continue;
      if (rule.requireScheduledDay && contracted === 0) continue;
      if (rule.minWeeklyContractedHours != null && weeklyHours < rule.minWeeklyContractedHours) continue;
      const hours = rule.hoursBasis === "contractedThatDay" ? contracted / 60 : rule.fixedHours ?? 0;
      if (hours <= 0) continue;
      const rate = rateFor(rule.rateBase, ctx, minimumWage) * rule.multiplier;
      const line: PayLine = {
        category: "PAID_HOLIDAY", ruleId: rule.id, ruleName: rule.name, date,
        hours, ratePerHour: rate, amount: hours * rate,
      };
      const current = best.get(date);
      if (!current || line.amount > current.amount) best.set(date, line);
    }
  }
  return [...best.values()].sort((a, b) => a.date!.localeCompare(b.date!));
}
