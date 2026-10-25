import type { WorkerContext } from "./contract";
import { resolveDayType } from "./dayTypes";
import { DAY, toMinutes } from "./time";
import type { DayCalendar, DayType, PayPeriod, Rule, SegmentRule, Shift } from "./types";
import { weekForDate, weekdayOf } from "./week";

export interface Interval {
  s: number;
  e: number;
}

export interface Segment {
  workerId: string;
  shiftId: string;
  date: string;
  weekId: string;
  dayType: DayType;
  startMin: number;
  endMin: number;
  minutes: number;
  dailyBefore: number;
  weeklyBefore: number;
}

export interface SegmentOptions {
  timeWindows: { from: string; to: string }[];
  dailyThresholds: number[];
  weeklyThresholds: number[];
  useContractDaily: boolean;
  useContractWeekly: boolean;
}

export function isSegmentRule(rule: Rule): rule is SegmentRule {
  return rule.category === "BASE" || rule.category === "OVERTIME" || rule.category === "NIGHT" || rule.category === "HOLIDAY";
}

export function collectSegmentOptions(rules: Rule[]): SegmentOptions {
  const opts: SegmentOptions = { timeWindows: [], dailyThresholds: [], weeklyThresholds: [], useContractDaily: false, useContractWeekly: false };
  const seenWindows = new Set<string>();
  for (const rule of rules) {
    if (!isSegmentRule(rule)) continue;
    for (const c of rule.conditions) {
      switch (c.kind) {
        case "timeOfDay": {
          const key = `${c.from}-${c.to}`;
          if (!seenWindows.has(key)) {
            seenWindows.add(key);
            opts.timeWindows.push({ from: c.from, to: c.to });
          }
          break;
        }
        case "beyondHoursDaily":
        case "withinHoursDaily":
          if (!opts.dailyThresholds.includes(c.hours * 60)) opts.dailyThresholds.push(c.hours * 60);
          break;
        case "beyondHoursWeekly":
          if (!opts.weeklyThresholds.includes(c.hours * 60)) opts.weeklyThresholds.push(c.hours * 60);
          break;
        case "beyondContractDaily":
          opts.useContractDaily = true;
          break;
        case "beyondContractWeekly":
          opts.useContractWeekly = true;
          break;
        default:
          break;
      }
    }
  }
  return opts;
}

export function paidIntervals(shift: Shift): Interval[] {
  const s = toMinutes(shift.start);
  let e = toMinutes(shift.end);
  if (e <= s) e += DAY;
  let intervals: Interval[] = [{ s, e }];
  for (const b of shift.breaks) {
    let bs = toMinutes(b.start);
    let be = toMinutes(b.end);
    // A break more than 12 hours before the shift start is on the next clock day (e.g. 00:30 in an 18:00-02:00 shift);
    // one slightly before the start is an owner typo and is clipped to the shift.
    if (bs < s - 720) bs += DAY;
    if (be <= bs) be += DAY;
    intervals = subtract(intervals, { s: Math.max(bs, s), e: Math.min(be, e) });
  }
  return intervals.filter((i) => i.e > i.s);
}

function subtract(list: Interval[], cut: Interval): Interval[] {
  const out: Interval[] = [];
  for (const i of list) {
    if (cut.e <= i.s || cut.s >= i.e) {
      out.push(i);
      continue;
    }
    if (cut.s > i.s) out.push({ s: i.s, e: cut.s });
    if (cut.e < i.e) out.push({ s: cut.e, e: i.e });
  }
  return out;
}

export function paidMinutes(shift: Shift): number {
  return paidIntervals(shift).reduce((n, i) => n + (i.e - i.s), 0);
}

function instantAtPaidOffset(intervals: Interval[], offset: number): number | undefined {
  let acc = 0;
  for (const i of intervals) {
    const len = i.e - i.s;
    if (offset < acc + len) return i.s + (offset - acc);
    acc += len;
  }
  return undefined;
}

function splitAt(intervals: Interval[], instants: number[]): Interval[] {
  const sorted = [...new Set(instants)].sort((a, b) => a - b);
  const out: Interval[] = [];
  for (const i of intervals) {
    let cursor = i.s;
    for (const t of sorted) {
      if (t > cursor && t < i.e) {
        out.push({ s: cursor, e: t });
        cursor = t;
      }
    }
    out.push({ s: cursor, e: i.e });
  }
  return out;
}

export function buildSegments(args: {
  ctx: WorkerContext;
  shifts: Shift[];
  period: PayPeriod;
  calendar: DayCalendar;
  options: SegmentOptions;
}): Segment[] {
  const { ctx, period, calendar, options } = args;
  const shifts = args.shifts
    .filter((s) => s.workerId === ctx.worker.id && s.kind === "work")
    .sort((a, b) => (a.date === b.date ? a.start.localeCompare(b.start) : a.date.localeCompare(b.date)));

  const dailyPaid = new Map<string, number>();
  const weeklyPaid = new Map<string, number>();
  const segments: Segment[] = [];

  for (const shift of shifts) {
    const week = weekForDate(period, shift.date);
    if (!week) continue;
    const intervals = paidIntervals(shift);
    const total = intervals.reduce((n, i) => n + (i.e - i.s), 0);
    if (total === 0) continue;

    const dailyBefore0 = dailyPaid.get(shift.date) ?? 0;
    const weeklyBefore0 = weeklyPaid.get(week.id) ?? 0;

    const instants: number[] = [0, DAY, 2 * DAY];
    for (const w of options.timeWindows) {
      const f = toMinutes(w.from);
      const t = toMinutes(w.to);
      instants.push(f, t, f + DAY, t + DAY);
    }
    const dailyThresholds = [...options.dailyThresholds];
    if (options.useContractDaily) dailyThresholds.push(ctx.contractedMinutesByWeekday[weekdayOf(shift.date)]);
    const weeklyThresholds = [...options.weeklyThresholds];
    if (options.useContractWeekly) weeklyThresholds.push(ctx.contractedWeeklyMinutes);
    for (const t of dailyThresholds) {
      const off = t - dailyBefore0;
      if (off > 0 && off < total) {
        const at = instantAtPaidOffset(intervals, off);
        if (at !== undefined) instants.push(at);
      }
    }
    for (const t of weeklyThresholds) {
      const off = t - weeklyBefore0;
      if (off > 0 && off < total) {
        const at = instantAtPaidOffset(intervals, off);
        if (at !== undefined) instants.push(at);
      }
    }

    const dayType = resolveDayType(calendar, ctx.worker, shift.date);
    let paidSoFar = 0;
    for (const piece of splitAt(intervals, instants)) {
      const minutes = piece.e - piece.s;
      segments.push({
        workerId: ctx.worker.id,
        shiftId: shift.id,
        date: shift.date,
        weekId: week.id,
        dayType,
        startMin: piece.s,
        endMin: piece.e,
        minutes,
        dailyBefore: dailyBefore0 + paidSoFar,
        weeklyBefore: weeklyBefore0 + paidSoFar,
      });
      paidSoFar += minutes;
    }
    dailyPaid.set(shift.date, dailyBefore0 + total);
    weeklyPaid.set(week.id, weeklyBefore0 + total);
  }
  return segments;
}
