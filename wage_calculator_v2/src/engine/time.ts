export const DAY = 1440;

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export function minutesOfDay(abs: number): number {
  return ((abs % DAY) + DAY) % DAY;
}

export function toClock(abs: number): string {
  const m = minutesOfDay(abs);
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}
