import {
  computePeriod, datesBetween, toClock, weekForDate, weekdayOf,
  type CalculateInput, type Config, type ContractDay, type DayType, type Rule, type Shift, type Worker,
} from "@/engine";

export interface PreviewSample {
  hourlyWage: number;
  weeklyContractedHours: number;
  contractedHoursThatDay: number;
  date: string;
  start: string;
  end: string;
  breakMinutes: number;
  dayType: DayType;
}

const PREVIEW_WEEK: Config["week"] = { mode: "weekday", startWeekday: 1, startDayOfMonth: 1, remainder: "separate", monthAttribution: "weekEnd", hourLimitWarning: null };

function dayOf(hours: number): ContractDay {
  return { start: "00:00", end: toClock(Math.round(hours * 60) % 1440), breakMinutes: 0 };
}

/**
 * The month whose pay period contains the date: the date's own month, else the next, else the previous
 * (a week at a month boundary belongs to only one month, depending on the attribution).
 */
function monthContaining(date: string): { year: number; month: number } {
  const y = Number(date.slice(0, 4));
  const m = Number(date.slice(5, 7));
  const next = m === 12 ? { year: y + 1, month: 1 } : { year: y, month: m + 1 };
  const prev = m === 1 ? { year: y - 1, month: 12 } : { year: y, month: m - 1 };
  for (const c of [{ year: y, month: m }, next, prev]) {
    if (weekForDate(computePeriod(PREVIEW_WEEK, c.year, c.month), date)) return c;
  }
  return { year: y, month: m };
}

/** Sample worker: the sample day's contracted hours on its weekday, the rest of the weekly hours on one other weekday. */
export function buildPreviewInput(rule: Rule, s: PreviewSample, minimumWage: number): CalculateInput {
  const wd = weekdayOf(s.date);
  const other = (wd + 3) % 7;
  const contract: Record<number, ContractDay | null> = {};
  if (s.contractedHoursThatDay > 0) contract[wd] = dayOf(s.contractedHoursThatDay);
  const remaining = s.weeklyContractedHours - s.contractedHoursThatDay;
  if (remaining > 0) contract[other] = dayOf(Math.min(remaining, 23.98));

  const worker: Worker = {
    id: "preview", name: "예시 직원", hourlyWage: s.hourlyWage, startDate: null, endDate: null,
    restWeekday: s.dayType === "restday" ? wd : (wd + 6) % 7, contract, active: true,
  };

  const overrides: Record<string, DayType> = {};
  if (s.dayType !== "weekday" && s.dayType !== "weekend" && s.dayType !== "restday") overrides[s.date] = s.dayType;

  const config: Config = {
    id: "preview", name: "미리보기", builtin: false, schemaVersion: 1, minimumWage,
    week: PREVIEW_WEEK,
    calendar: { weekendWeekdays: s.dayType === "weekend" ? [wd] : [], overrides, customTypes: [] },
    rules: [rule],
  };

  const breaks = s.breakMinutes > 0 ? [midBreak(s.start, s.end, s.breakMinutes)] : [];
  const shifts: Shift[] = [{ id: "sample", workerId: "preview", date: s.date, start: s.start, end: s.end, breaks, kind: "work" }];

  const { year, month } = monthContaining(s.date);
  const period = computePeriod(PREVIEW_WEEK, year, month);
  const week = weekForDate(period, s.date);
  if (week) {
    for (const d of datesBetween(week.start, week.end)) {
      if (d !== s.date && contract[weekdayOf(d)]) {
        shifts.push({ id: `leave-${d}`, workerId: "preview", date: d, start: "00:00", end: "00:01", breaks: [], kind: "leave" });
      }
    }
  }
  return { config, workers: [worker], shifts, year, month };
}

export function midBreak(start: string, end: string, minutes: number): { start: string; end: string } {
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  const s = sh * 60 + sm;
  let e = eh * 60 + em;
  if (e <= s) e += 1440;
  const mid = Math.floor((s + e) / 2 - minutes / 2);
  return { start: toClock(mid), end: toClock(mid + minutes) };
}
