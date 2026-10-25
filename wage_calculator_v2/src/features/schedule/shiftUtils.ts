import { addDays, differenceInCalendarDays, parseISO } from "date-fns";
import { datesBetween, isEmployedOn, toClock, toMinutes, weekdayOf, type PayPeriod, type Shift, type Worker } from "@/engine";
import { newId } from "@/lib/ids";
import { midBreak } from "@/features/rules/preview";

export function shiftFromContract(worker: Worker, date: string): Shift | null {
  const day = worker.contract[weekdayOf(date)];
  if (!day) return null;
  return {
    id: newId(), workerId: worker.id, date, start: day.start, end: day.end,
    breaks: day.breakMinutes > 0 ? [midBreak(day.start, day.end, day.breakMinutes)] : [],
    kind: "work",
  };
}

export function fillFromContract(workers: Worker[], existing: Shift[], period: PayPeriod): Shift[] {
  const have = new Set(existing.map((s) => `${s.workerId}|${s.date}`));
  const out: Shift[] = [];
  for (const w of workers) {
    if (!w.active) continue;
    for (const date of datesBetween(period.start, period.end)) {
      if (!isEmployedOn(w, date) || have.has(`${w.id}|${date}`)) continue;
      const s = shiftFromContract(w, date);
      if (s) out.push(s);
    }
  }
  return out;
}

function absoluteSpan(s: Shift): [number, number] {
  const dayOffset = differenceInCalendarDays(parseISO(s.date), parseISO("2000-01-01")) * 1440;
  const start = dayOffset + toMinutes(s.start);
  let end = dayOffset + toMinutes(s.end);
  if (end <= start) end += 1440;
  return [start, end];
}

export function shiftsOverlap(a: Shift, b: Shift): boolean {
  if (a.workerId !== b.workerId || a.id === b.id) return false;
  const [as, ae] = absoluteSpan(a);
  const [bs, be] = absoluteSpan(b);
  return as < be && bs < ae;
}

export function nextDate(date: string): string {
  const d = addDays(parseISO(date), 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export { toClock };
