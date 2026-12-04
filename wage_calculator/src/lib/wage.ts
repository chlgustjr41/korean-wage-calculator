import { BasicInfo } from "../database/component/BasicInfo";
import { WorkerInfo } from "../database/component/WorkerInfo";

/**
 * Pay formulas of the calculator, kept identical to the original
 * CalculateWageButton / WorkerScheduleInput so both screens give the same numbers.
 */

/** Largest gap (in hours) between the two totals that still counts as a match. */
export const TIME_DELTA = 0.25;

export const EMPTY_WEEKLY_HOURS = ["", "", "", "", "", ""];
export const EMPTY_DAY_NIGHT_HOURS = ["", ""];
export const EMPTY_HOLIDAY_HOUR = [""];

/** "HH:MM" to decimal hours. An empty slot is 0. */
export const timeToHours = (time: string | undefined | null): number => {
  if (!time) return 0;
  const [hour, minute] = time.split(":");
  return +hour + +minute / 60;
};

/** Hour and minute as the stored "HH:MM" string. */
export const toTimeString = (hour: number, minute: number): string =>
  `${hour.toString().padStart(2, "0")}:${minute.toString().padStart(2, "0")}`;

/** Decimal hours as "H:MM" for reading next to a paper sheet. */
export const formatHours = (hours: number): string => {
  const totalMinutes = Math.round(hours * 60);
  return `${Math.floor(totalMinutes / 60)}:${(totalMinutes % 60).toString().padStart(2, "0")}`;
};

export const sumHours = (times: string[] | undefined): number =>
  (times ?? []).reduce((total, time) => total + timeToHours(time), 0);

export const weeklyTotal = (worker: WorkerInfo): number => sumHours(worker.weeklyHours);
export const dayNightTotal = (worker: WorkerInfo): number => sumHours(worker.dayNightHours);

export type CheckStatus = "empty" | "match" | "mismatch";

export interface TimeCheck {
  status: CheckStatus;
  /** weekly total minus day+night total, in hours */
  difference: number;
}

/** The left total (weeks) and the right total (day + night) must describe the same hours. */
export const checkTotals = (worker: WorkerInfo): TimeCheck => {
  // The original compares the two totals after rounding each to 2 decimals.
  const weekly = +weeklyTotal(worker).toFixed(2);
  const dayNight = +dayNightTotal(worker).toFixed(2);
  const difference = weekly - dayNight;
  if (weekly === 0 && dayNight === 0) return { status: "empty", difference };
  return { status: Math.abs(difference) < TIME_DELTA ? "match" : "mismatch", difference };
};

/** Does this week reach the minimum hours for weekly holiday allowance? */
export const weekEarnsHolidayAllowance = (time: string, basicInfo: BasicInfo): boolean =>
  timeToHours(time) >= basicInfo.holidayAllowanceMinimumWorkTime;

/** Paid holiday hours of one week: week hours / weekly working days. */
export const weekHolidayHours = (time: string, basicInfo: BasicInfo): number =>
  weekEarnsHolidayAllowance(time, basicInfo) ? timeToHours(time) / basicInfo.weeklyWorkingDays : 0;

export const holidayAllowanceHours = (worker: WorkerInfo, basicInfo: BasicInfo): number =>
  worker.weeklyHours.reduce((total, time) => total + weekHolidayHours(time, basicInfo), 0);

export const dayPay = (worker: WorkerInfo): number =>
  timeToHours(worker.dayNightHours[0]) * worker.wage;

export const nightPay = (worker: WorkerInfo, basicInfo: BasicInfo): number =>
  timeToHours(worker.dayNightHours[1]) * basicInfo.minimumWage * basicInfo.lateNightWorkMultiplier;

/** 월급: day hours at the worker's wage plus night hours at minimum wage x multiplier. */
export const dayNightWage = (worker: WorkerInfo, basicInfo: BasicInfo): number =>
  dayPay(worker) + nightPay(worker, basicInfo);

/** 주휴 수당: holiday hours at minimum wage. */
export const holidayAllowance = (worker: WorkerInfo, basicInfo: BasicInfo): number =>
  holidayAllowanceHours(worker, basicInfo) * basicInfo.minimumWage;

/**
 * 공휴일 추가 수당. Public-holiday hours are paid at 1.5x, but those hours are already
 * inside the day/night totals, so only the extra part (x0.5) is added here.
 * The rate and the base wage are fixed for now; v1.2 makes them settings.
 */
export const HOLIDAY_PAY_RATE = 1.5;
export const HOLIDAY_EXTRA_RATE = HOLIDAY_PAY_RATE - 1;

export const holidayWorkHours = (worker: WorkerInfo): number => timeToHours(worker.holidayHour?.[0]);

export const holidayExtraPay = (worker: WorkerInfo, basicInfo: BasicInfo): number =>
  holidayWorkHours(worker) * basicInfo.minimumWage * HOLIDAY_EXTRA_RATE;

/** 추가 수당 합계: every extra allowance of a worker. Only the public-holiday one exists so far. */
export const extraPayTotal = (worker: WorkerInfo, basicInfo: BasicInfo): number =>
  holidayExtraPay(worker, basicInfo);

/** Name of a worker's total, shared by the pay slip, the roster and the Excel sheet. */
export const TOTAL_PAY_LABEL = "월급 + 주휴 + 추가 수당";

export const workerTotal = (worker: WorkerInfo, basicInfo: BasicInfo): number =>
  dayNightWage(worker, basicInfo) + holidayAllowance(worker, basicInfo) + extraPayTotal(worker, basicInfo);

export const grandTotal = (workers: WorkerInfo[], basicInfo: BasicInfo): number =>
  workers.reduce((total, worker) => total + workerTotal(worker, basicInfo), 0);

export const formatWon = (amount: number): string =>
  `${Math.round(amount).toLocaleString("ko-KR")}원`;
