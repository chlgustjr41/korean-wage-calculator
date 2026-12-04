import { BasicInfo } from "../database/component/BasicInfo";
import { ExtraPayBase, ExtraPayItem } from "../database/component/ExtraPayItem";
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

/*
 * 추가 수당. Some hours are paid at a multiple of an hourly wage, for example 공휴일 at 1.5 times.
 * Those hours are already inside the day/night totals at 1 time, so only the part of the
 * multiplier above 1 is added here: hours x base wage x (rate - 1).
 */

export const HOLIDAY_ITEM_ID = "holiday";

/** 공휴일 as it is until the user changes it in the settings. */
export const DEFAULT_HOLIDAY_ITEM: ExtraPayItem = { id: HOLIDAY_ITEM_ID, name: "공휴일", rate: 1.5, base: "minimum" };

/** The kinds of 추가 수당 in use. 공휴일 always exists and comes first. */
export const extraPayItems = (basicInfo: BasicInfo): ExtraPayItem[] => {
  // Firebase returns a list with gaps as an object, so read it either way.
  const saved = (Object.values(basicInfo.extraPayItems ?? {}) as (ExtraPayItem | null)[]).filter(
    (item): item is ExtraPayItem => !!item && typeof item.id === "string"
  );
  const holiday = saved.find((item) => item.id === HOLIDAY_ITEM_ID) ?? DEFAULT_HOLIDAY_ITEM;
  return [holiday, ...saved.filter((item) => item.id !== HOLIDAY_ITEM_ID)];
};

/** The part of a multiplier that is paid on top: 1.5 gives 0.5. Never negative. */
export const extraMultiplier = (item: ExtraPayItem): number => Math.max((+item.rate || 0) - 1, 0);

/** A worker's monthly hours of one kind, as the stored "HH:MM" string. */
export const extraHours = (worker: WorkerInfo, item: ExtraPayItem): string =>
  (item.id === HOLIDAY_ITEM_ID ? worker.holidayHour?.[0] : worker.extraHours?.[item.id]) ?? "";

export const withExtraHours = (worker: WorkerInfo, item: ExtraPayItem, time: string): WorkerInfo => {
  if (item.id === HOLIDAY_ITEM_ID) return { ...worker, holidayHour: [time] };
  const next = { ...(worker.extraHours ?? {}) };
  if (time) next[item.id] = time;
  else delete next[item.id];
  return { ...worker, extraHours: next };
};

/** The base wage of one kind for this worker: the worker's own choice if there is one, else the setting. */
export const extraBase = (worker: WorkerInfo, item: ExtraPayItem): ExtraPayBase =>
  worker.extraBaseOverride?.[item.id] ?? item.base;

export const hasExtraBaseOverride = (worker: WorkerInfo, item: ExtraPayItem): boolean =>
  extraBase(worker, item) !== item.base;

/** Only a choice that differs from the setting is stored, so a worker without one follows later setting changes. */
export const withExtraBase = (worker: WorkerInfo, item: ExtraPayItem, base: ExtraPayBase): WorkerInfo => {
  const next = { ...(worker.extraBaseOverride ?? {}) };
  if (base === item.base) delete next[item.id];
  else next[item.id] = base;
  return { ...worker, extraBaseOverride: next };
};

export const extraBaseWage = (worker: WorkerInfo, item: ExtraPayItem, basicInfo: BasicInfo): number =>
  extraBase(worker, item) === "worker" ? worker.wage : basicInfo.minimumWage;

export const extraPay = (worker: WorkerInfo, item: ExtraPayItem, basicInfo: BasicInfo): number =>
  timeToHours(extraHours(worker, item)) * extraBaseWage(worker, item, basicInfo) * extraMultiplier(item);

/** 추가 수당 합계: every kind of one worker. */
export const extraPayTotal = (worker: WorkerInfo, basicInfo: BasicInfo): number =>
  extraPayItems(basicInfo).reduce((total, item) => total + extraPay(worker, item, basicInfo), 0);

/** Every kind's hours of one worker, added up. */
export const extraHoursTotal = (worker: WorkerInfo, basicInfo: BasicInfo): number =>
  extraPayItems(basicInfo).reduce((total, item) => total + timeToHours(extraHours(worker, item)), 0);

export interface ExtraHoursCheck {
  /** all 추가 수당 hours */
  total: number;
  /** the worked hours they are part of: the weekly totals */
  limit: number;
  /** hours above the limit, 0 when within it */
  over: number;
  exceeds: boolean;
}

/**
 * 추가 수당 hours are worked hours counted a second time for their extra rate,
 * so all kinds together can never be more than the weekly totals.
 */
export const checkExtraHours = (worker: WorkerInfo, basicInfo: BasicInfo): ExtraHoursCheck => {
  const total = extraHoursTotal(worker, basicInfo);
  const limit = weeklyTotal(worker);
  // Compare as shown on screen, in whole minutes.
  const over = Math.max(Math.round((total - limit) * 60) / 60, 0);
  return { total, limit, over, exceeds: over > 0 };
};

/** For 초기화: all 추가 수당 hours gone, the worker's base wage choices kept. */
export const withoutExtraHours = (worker: WorkerInfo): WorkerInfo => {
  const { extraHours: _removed, ...rest } = worker;
  return { ...rest, holidayHour: [...EMPTY_HOLIDAY_HOUR] };
};

/** For deleting a kind in the settings: its hours and base wage choice leave the worker too. */
export const withoutExtraItem = (worker: WorkerInfo, itemId: string): WorkerInfo => {
  const hours = { ...(worker.extraHours ?? {}) };
  const overrides = { ...(worker.extraBaseOverride ?? {}) };
  delete hours[itemId];
  delete overrides[itemId];
  return { ...worker, extraHours: hours, extraBaseOverride: overrides };
};

/** A key for a new kind that is safe in Firebase (no dots or slashes). */
export const newExtraPayItemId = (): string =>
  `x${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Name of a worker's total, shared by the pay slip, the roster and the Excel sheet. */
export const TOTAL_PAY_LABEL = "월급 + 주휴 + 추가 수당";

export const workerTotal = (worker: WorkerInfo, basicInfo: BasicInfo): number =>
  dayNightWage(worker, basicInfo) + holidayAllowance(worker, basicInfo) + extraPayTotal(worker, basicInfo);

export const grandTotal = (workers: WorkerInfo[], basicInfo: BasicInfo): number =>
  workers.reduce((total, worker) => total + workerTotal(worker, basicInfo), 0);

export const formatWon = (amount: number): string =>
  `${Math.round(amount).toLocaleString("ko-KR")}원`;
