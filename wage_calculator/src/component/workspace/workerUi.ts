/** Looks and small helpers shared by the 근로자 정보 list and its pop-ups. */

export const actionButton =
  "flex h-11 items-center gap-1.5 rounded-md border px-3 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2321]";

export const plainButton = `${actionButton} border-[#8A968E] bg-white hover:bg-[#F4F6F4]`;

export const dialogButton = `${actionButton} h-12 justify-center px-5 text-base`;

export const fieldClass =
  "h-12 w-full rounded-md border border-[#8A968E] bg-white px-3 text-lg transition-shadow focus:border-[#0B6B25] focus:outline-none focus:ring-2 focus:ring-[#0B6B25]";

export const won = (amount: number) => `${Math.round(amount).toLocaleString("ko-KR")}원`;

const dayFormat = new Intl.DateTimeFormat("ko-KR", { year: "numeric", month: "long", day: "numeric" });
const momentFormat = new Intl.DateTimeFormat("ko-KR", {
  year: "numeric",
  month: "long",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

/** 2026년 12월 3일 */
export const formatDay = (at: number) => dayFormat.format(at);
/** 2026년 12월 3일 오후 2:05 */
export const formatMoment = (at: number) => momentFormat.format(at);

/** 90 → "약 3개월", 12 → "12일" */
export const formatDays = (days: number) => {
  if (days < 31) return `${days}일`;
  if (days < 365) return `약 ${Math.round(days / 30)}개월`;
  const years = Math.floor(days / 365);
  const months = Math.round((days - years * 365) / 30);
  return months > 0 ? `약 ${years}년 ${months}개월` : `약 ${years}년`;
};
