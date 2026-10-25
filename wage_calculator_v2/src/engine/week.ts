import { addDays, addMonths, differenceInCalendarDays, format, getDay, parseISO, subDays } from "date-fns";
import type { PayPeriod, Week, WeekDefinition } from "./types";

const fmt = (d: Date) => format(d, "yyyy-MM-dd");

export function computePeriod(def: WeekDefinition, year: number, month: number): PayPeriod {
  return def.mode === "weekday" ? weekdayPeriod(def, year, month) : datePeriod(def, year, month);
}

function weekdayPeriod(def: WeekDefinition, year: number, month: number): PayPeriod {
  const monthStart = new Date(year, month - 1, 1);
  const monthEnd = subDays(addMonths(monthStart, 1), 1);
  let cursor = monthStart;
  while (getDay(cursor) !== def.startWeekday) cursor = subDays(cursor, 1);
  const weeks: Week[] = [];
  while (cursor <= monthEnd) {
    const end = addDays(cursor, 6);
    if (owns(def.monthAttribution, cursor, end, month)) {
      weeks.push({ id: fmt(cursor), start: fmt(cursor), end: fmt(end) });
    }
    cursor = addDays(cursor, 7);
  }
  return { year, month, start: weeks[0].start, end: weeks[weeks.length - 1].end, weeks };
}

function owns(attr: WeekDefinition["monthAttribution"], start: Date, end: Date, month: number): boolean {
  switch (attr) {
    case "weekStart":
      return start.getMonth() + 1 === month;
    case "weekEnd":
      return end.getMonth() + 1 === month;
    case "majority": {
      let n = 0;
      for (let i = 0; i < 7; i++) if (addDays(start, i).getMonth() + 1 === month) n++;
      return n >= 4;
    }
  }
}

function datePeriod(def: WeekDefinition, year: number, month: number): PayPeriod {
  const start = new Date(year, month - 1, def.startDayOfMonth);
  const end = subDays(addMonths(start, 1), 1);
  const weeks: Week[] = [];
  let cursor = start;
  while (cursor <= end) {
    let wEnd = addDays(cursor, 6);
    if (wEnd > end) wEnd = end;
    weeks.push({ id: fmt(cursor), start: fmt(cursor), end: fmt(wEnd) });
    cursor = addDays(wEnd, 1);
  }
  if (def.remainder === "merge" && weeks.length > 1) {
    const last = weeks[weeks.length - 1];
    const length = differenceInCalendarDays(parseISO(last.end), parseISO(last.start)) + 1;
    if (length < 7) {
      weeks.pop();
      weeks[weeks.length - 1].end = last.end;
    }
  }
  return { year, month, start: fmt(start), end: fmt(end), weeks };
}

export function weekForDate(period: PayPeriod, date: string): Week | undefined {
  return period.weeks.find((w) => w.start <= date && date <= w.end);
}

export function datesBetween(start: string, end: string): string[] {
  const out: string[] = [];
  let d = parseISO(start);
  const last = parseISO(end);
  while (d <= last) {
    out.push(fmt(d));
    d = addDays(d, 1);
  }
  return out;
}

export function weekdayOf(date: string): number {
  return getDay(parseISO(date));
}
