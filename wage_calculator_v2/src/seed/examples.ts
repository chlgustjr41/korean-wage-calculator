// Made-up sample data (October 2026) for trying out the app. No real people.
import type { ContractDay, Shift, Worker } from "../engine";

const WAGE = 10320;
const RANGE_START = "2026-09-28";
const RANGE_END = "2026-10-25";

function datesInRange(): { date: string; weekday: number }[] {
  const out: { date: string; weekday: number }[] = [];
  const [y, m, d] = RANGE_START.split("-").map(Number);
  for (let i = 0; i < 28; i++) {
    const dt = new Date(Date.UTC(y, m - 1, d + i));
    out.push({ date: dt.toISOString().slice(0, 10), weekday: dt.getUTCDay() });
  }
  if (out[out.length - 1].date !== RANGE_END) throw new Error("예시 기간 계산 오류");
  return out;
}

function makeWorker(n: number, name: string, weekdays: number[], day: ContractDay, restWeekday: number): Worker {
  const contract: Record<number, ContractDay | null> = {};
  for (const wd of weekdays) contract[wd] = { ...day };
  return { id: `seed-example-${n}`, name, hourlyWage: WAGE, startDate: "2026-09-28", endDate: null, restWeekday, contract, active: true };
}

function regularShifts(
  n: number,
  weekdays: number[],
  start: string,
  end: string,
  brk: { start: string; end: string },
  tweak: (date: string, s: Shift) => Shift | null = (_d, s) => s
): Shift[] {
  const out: Shift[] = [];
  for (const { date, weekday } of datesInRange()) {
    if (!weekdays.includes(weekday)) continue;
    const base: Shift = { id: `seed-example-${n}-${date}`, workerId: `seed-example-${n}`, date, start, end, breaks: [{ ...brk }], kind: "work" };
    const shift = tweak(date, base);
    if (shift) out.push(shift);
  }
  return out;
}

export function buildExamples(): { workers: Worker[]; shifts: Shift[] } {
  const ex1 = makeWorker(1, "예시) 카페 월수금", [1, 3, 5], { start: "10:00", end: "16:00", breakMinutes: 30 }, 0);
  const ex2 = makeWorker(2, "예시) 식당 저녁", [2, 3, 4, 5, 6], { start: "17:00", end: "23:00", breakMinutes: 30 }, 0);
  const ex3 = makeWorker(3, "예시) 주말 단기", [6, 0], { start: "12:00", end: "17:30", breakMinutes: 30 }, 1);

  const shifts: Shift[] = [
    ...regularShifts(1, [1, 3, 5], "10:00", "16:00", { start: "12:30", end: "13:00" }),
    {
      id: "seed-example-1-2026-10-17-extra", workerId: "seed-example-1", date: "2026-10-17",
      start: "18:00", end: "00:00", breaks: [], kind: "work",
    },
    ...regularShifts(2, [2, 3, 4, 5, 6], "17:00", "23:00", { start: "19:00", end: "19:30" }, (date, s) => {
      if (date === "2026-10-08") return null;
      return date === "2026-10-17" ? { ...s, end: "01:00" } : s;
    }),
    ...regularShifts(3, [6, 0], "12:00", "17:30", { start: "14:30", end: "15:00" }, (date, s) =>
      date === "2026-10-11" ? { ...s, end: "23:30" } : s
    ),
  ];
  return { workers: [ex1, ex2, ex3], shifts };
}
