import type { DayCalendar, DayType } from "./types";
import { weekdayOf } from "./week";

export function resolveDayType(
  calendar: DayCalendar,
  worker: { restWeekday: number | null } | null,
  date: string
): DayType {
  const override = calendar.overrides[date];
  if (override) return override;
  const wd = weekdayOf(date);
  if (worker && worker.restWeekday === wd) return "restday";
  if (calendar.weekendWeekdays.includes(wd)) return "weekend";
  return "weekday";
}
