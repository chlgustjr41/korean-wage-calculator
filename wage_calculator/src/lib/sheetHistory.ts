/**
 * 지난 근무표 (v1.6): the record made of a timesheet when it is reset.
 * Pure functions; the time is passed in so they can be tested.
 */
import { BasicInfo } from "../database/component/BasicInfo";
import { SheetRecord, SheetRecordExtra, SheetRecordRow } from "../database/component/SheetRecord";
import { WorkerInfo } from "../database/component/WorkerInfo";
import {
  checkTotals,
  dayNightTotal,
  dayNightWage,
  extraBase,
  extraHours,
  extraHoursTotal,
  extraPay,
  extraPayItems,
  extraPayTotal,
  holidayAllowance,
  holidayAllowanceHours,
  sumHours,
  timeToHours,
  weeklyTotal,
  withExtraBase,
  withExtraHours,
} from "./wage";

export const MAX_SHEET_TITLE = 40;

/** A title as it is stored: no spaces around it, never longer than the limit. */
export const cleanSheetTitle = (title: string | undefined | null): string =>
  (title ?? "").trim().slice(0, MAX_SHEET_TITLE);

/**
 * The title a timesheet is offered when it has none: pay is worked out at the start of a month
 * for the month before, so "11월 급여" in December and "12월 급여" in January.
 */
export const defaultSheetTitle = (now: number): string => {
  const month = new Date(now).getMonth(); // 0 for January
  return `${month === 0 ? 12 : month}월 급여`;
};

/** Firebase cannot store NaN or Infinity (a division by a setting that is still 0 gives one). */
const finite = (amount: number): number => (Number.isFinite(amount) ? amount : 0);

const hasHours = (worker: WorkerInfo, basicInfo: BasicInfo): boolean =>
  weeklyTotal(worker) > 0 || dayNightTotal(worker) > 0 || extraHoursTotal(worker, basicInfo) > 0;

/** Is there anything on the timesheet worth keeping? An empty sheet leaves no record. */
export const sheetHasHours = (workers: WorkerInfo[], basicInfo: BasicInfo): boolean =>
  workers.some((worker) => hasHours(worker, basicInfo));

/** A key that is safe in Firebase and sorts by time. */
export const newSheetRecordId = (now: number): string =>
  `s${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const padded = (times: string[] | undefined, length: number): string[] =>
  Array.from({ length }, (_, i) => times?.[i] ?? "");

const recordRow = (worker: WorkerInfo, basicInfo: BasicInfo): SheetRecordRow => {
  const extras: SheetRecordExtra[] = extraPayItems(basicInfo)
    .filter((item) => timeToHours(extraHours(worker, item)) > 0)
    .map((item) => ({
      id: item.id,
      name: item.name,
      rate: +item.rate || 0,
      base: extraBase(worker, item),
      hours: extraHours(worker, item),
      pay: finite(extraPay(worker, item, basicInfo)),
    }));
  const pay = finite(dayNightWage(worker, basicInfo));
  const holidayPay = finite(holidayAllowance(worker, basicInfo));
  const extra = finite(extraPayTotal(worker, basicInfo));
  return {
    name: worker.name,
    wage: finite(+worker.wage),
    weeklyHours: padded(worker.weeklyHours, 6),
    dayNightHours: padded(worker.dayNightHours, 2),
    extras,
    check: checkTotals(worker).status,
    holidayHours: finite(holidayAllowanceHours(worker, basicInfo)),
    pay,
    holidayPay,
    extraPay: extra,
    total: pay + holidayPay + extra,
  };
};

/**
 * The timesheet as a record: every active person in the sheet's order, with the hours typed
 * and the amounts they came to. Custom fields (phone numbers and the like) are left out.
 */
export const makeSheetRecord = (
  workers: WorkerInfo[],
  basicInfo: BasicInfo,
  title: string,
  now: number
): SheetRecord => {
  const rows = workers.map((worker) => recordRow(worker, basicInfo));
  return {
    id: newSheetRecordId(now),
    title: cleanSheetTitle(title),
    savedAt: now,
    basis: {
      minimumWage: finite(+basicInfo.minimumWage),
      lateNightWorkMultiplier: finite(+basicInfo.lateNightWorkMultiplier),
      holidayAllowanceMinimumWorkTime: finite(+basicInfo.holidayAllowanceMinimumWorkTime),
      weeklyWorkingDays: finite(+basicInfo.weeklyWorkingDays),
    },
    extraKinds: extraPayItems(basicInfo).map((item) => ({ id: item.id, name: item.name, rate: +item.rate || 0 })),
    rows,
    total: rows.reduce((sum, row) => sum + row.total, 0),
  };
};

const rowHasHours = (row: SheetRecordRow): boolean =>
  sumHours(row.weeklyHours) > 0 ||
  sumHours(row.dayNightHours) > 0 ||
  (row.extras ?? []).some((extra) => timeToHours(extra.hours) > 0);

export interface LoadedSheet {
  /** the roster, with the record's hours on everyone the record names */
  workers: WorkerInfo[];
  /** how many people of the record were found on the roster */
  loaded: number;
  /** people of the record with hours who are not on the roster now; their hours are not loaded */
  missing: string[];
  /** 추가 수당 kinds of the record with hours that are no longer in the settings */
  missingKinds: string[];
}

/**
 * A past timesheet put back on the roster (v1.6): only the hours that were typed.
 * People are found by name, each person once. Wages and settings stay as they are now,
 * so the amounts are worked out again and can differ from the stored ones.
 */
export const loadSheetRecord = (record: SheetRecord, workers: WorkerInfo[], basicInfo: BasicInfo): LoadedSheet => {
  const kinds = extraPayItems(basicInfo);
  const next = [...workers];
  const taken = new Set<number>();
  const missing: string[] = [];
  const missingKinds: string[] = [];
  let loaded = 0;

  record.rows.forEach((row) => {
    const at = next.findIndex((worker, i) => !taken.has(i) && worker.name === row.name);
    if (at < 0) {
      if (rowHasHours(row)) missing.push(row.name);
      return;
    }
    taken.add(at);
    loaded += 1;
    let worker: WorkerInfo = {
      ...next[at],
      weeklyHours: padded(row.weeklyHours, 6),
      dayNightHours: padded(row.dayNightHours, 2),
    };
    (row.extras ?? []).forEach((extra) => {
      const kind = kinds.find((item) => item.id === extra.id);
      if (kind) worker = withExtraBase(withExtraHours(worker, kind, extra.hours), kind, extra.base);
      else if (timeToHours(extra.hours) > 0 && !missingKinds.includes(extra.name)) missingKinds.push(extra.name);
    });
    next[at] = worker;
  });

  return { workers: next, loaded, missing, missingKinds };
};

const list = <T>(stored: unknown): T[] =>
  (Array.isArray(stored) ? stored : Object.values((stored as object) ?? {})).filter(Boolean) as T[];

/** Time slots keep their position, and an empty one is "": read each place on its own. */
const slots = (stored: unknown, length: number): string[] =>
  Array.from({ length }, (_, i) => {
    const value = (stored as Record<number, unknown> | undefined | null)?.[i];
    return typeof value === "string" ? value : "";
  });

const number = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) ? value : 0);

/**
 * The stored history as a list, newest first. Firebase leaves out empty lists and may return
 * a list as an object, so every part is read tolerantly.
 */
export const readSheetRecords = (stored: unknown): SheetRecord[] =>
  list<Partial<SheetRecord>>(stored)
    .filter((record) => typeof record.id === "string" && typeof record.savedAt === "number")
    .map((record) => {
      const rows = list<Partial<SheetRecordRow>>(record.rows).map(
        (row): SheetRecordRow => ({
          name: typeof row.name === "string" ? row.name : "",
          wage: number(row.wage),
          weeklyHours: slots(row.weeklyHours, 6),
          dayNightHours: slots(row.dayNightHours, 2),
          extras: list<SheetRecordExtra>(row.extras),
          check: row.check === "match" || row.check === "mismatch" ? row.check : "empty",
          holidayHours: number(row.holidayHours),
          pay: number(row.pay),
          holidayPay: number(row.holidayPay),
          extraPay: number(row.extraPay),
          total: number(row.total),
        })
      );
      return {
        id: record.id as string,
        title: typeof record.title === "string" ? record.title : "",
        savedAt: record.savedAt as number,
        basis: {
          minimumWage: number(record.basis?.minimumWage),
          lateNightWorkMultiplier: number(record.basis?.lateNightWorkMultiplier),
          holidayAllowanceMinimumWorkTime: number(record.basis?.holidayAllowanceMinimumWorkTime),
          weeklyWorkingDays: number(record.basis?.weeklyWorkingDays),
        },
        extraKinds: list<{ id: string; name: string; rate: number }>(record.extraKinds),
        rows,
        total: number(record.total),
      };
    })
    .sort((a, b) => b.savedAt - a.savedAt);

/** "2026년 12월 4일" */
export const formatDay = (at: number): string => {
  const date = new Date(at);
  return `${date.getFullYear()}년 ${date.getMonth() + 1}월 ${date.getDate()}일`;
};

/** What a record is called on screen: its title, or the day it was put away. */
export const sheetRecordTitle = (record: Pick<SheetRecord, "title" | "savedAt">): string =>
  record.title || `${formatDay(record.savedAt)}에 보관한 근무표`;
