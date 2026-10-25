import { isEmployedOn, type WorkerContext } from "./contract";
import { rateFor } from "./resolve";
import { paidMinutes } from "./segments";
import type { PayLine, PayPeriod, Shift, WeeklyRestRule } from "./types";
import { datesBetween, weekdayOf } from "./week";

export function weeklyRestLines(
  rule: WeeklyRestRule,
  ctx: WorkerContext,
  period: PayPeriod,
  shifts: Shift[],
  minimumWage: number
): PayLine[] {
  const mine = shifts.filter((s) => s.workerId === ctx.worker.id);
  const lines: PayLine[] = [];

  for (const week of period.weeks) {
    const dates = datesBetween(week.start, week.end);
    const contractedDates = dates.filter(
      (d) => ctx.contractedMinutesByWeekday[weekdayOf(d)] > 0 && isEmployedOn(ctx.worker, d)
    );
    const weekShifts = mine.filter((s) => s.date >= week.start && s.date <= week.end);

    const weekHours =
      rule.basis === "contracted"
        ? contractedDates.reduce((n, d) => n + ctx.contractedMinutesByWeekday[weekdayOf(d)], 0) / 60
        : weekShifts.filter((s) => s.kind === "work").reduce((n, s) => n + paidMinutes(s), 0) / 60;

    if (weekHours < rule.minWeeklyHours) continue;
    if (rule.requireAttendance) {
      if (contractedDates.length === 0) continue;
      const attended = new Set(weekShifts.map((s) => s.date));
      if (!contractedDates.every((d) => attended.has(d))) continue;
    }
    if (rule.requireEmployedThroughRestDay && ctx.worker.endDate && ctx.worker.endDate < week.end) continue;
    if (rule.requireEmployedThroughRestDay && ctx.worker.startDate && ctx.worker.startDate > week.end) continue;

    // "== null" also covers undefined: Firebase drops null fields on write, so a stored rule may come back without capHours.
    const capped = rule.capHours == null ? weekHours : Math.min(weekHours, rule.capHours);
    const restHours = (capped / rule.divisor) * rule.unitHours;
    const rate = rateFor(rule.rateBase, ctx, minimumWage) * rule.multiplier;
    lines.push({
      category: "WEEKLY_REST", ruleId: rule.id, ruleName: rule.name, weekId: week.id,
      hours: restHours, ratePerHour: rate, amount: restHours * rate,
    });
  }
  return lines;
}
