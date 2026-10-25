export function won(amount: number): string {
  return `${Math.round(amount).toLocaleString("ko-KR")}원`;
}

export function hours(h: number): string {
  const rounded = Math.round(h * 100) / 100;
  return `${rounded.toLocaleString("ko-KR")}시간`;
}

export const WEEKDAY_LABELS = ["일", "월", "화", "수", "목", "금", "토"];

export function monthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

export function neighborMonths(year: number, month: number): string[] {
  const prev = month === 1 ? [year - 1, 12] : [year, month - 1];
  const next = month === 12 ? [year + 1, 1] : [year, month + 1];
  return [monthKey(prev[0], prev[1]), monthKey(year, month), monthKey(next[0], next[1])];
}
