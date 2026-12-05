import { ExtraPayBase } from "./ExtraPayItem";

/** One 추가 수당 kind of one person, as it was when the timesheet was put away. */
export interface SheetRecordExtra {
  id: string;
  name: string;
  rate: number;
  base: ExtraPayBase;
  /** stored "HH:MM" */
  hours: string;
  pay: number;
}

/** One person's line of a past timesheet: what was typed, and what it came to. */
export interface SheetRecordRow {
  name: string;
  wage: number;
  weeklyHours: string[];
  dayNightHours: string[];
  /** only the kinds that had hours. Firebase drops an empty list, so it can be missing. */
  extras?: SheetRecordExtra[];
  check: "empty" | "match" | "mismatch";
  /** 주휴 수당 시간 */
  holidayHours: number;
  /** 월급 */
  pay: number;
  /** 주휴 수당 */
  holidayPay: number;
  /** 추가 수당 합계 */
  extraPay: number;
  total: number;
}

/**
 * A timesheet as it stood when 초기화 was pressed (v1.6): the hours, the settings they were
 * calculated with and the results. The amounts are stored, not recalculated, so a record keeps
 * showing what was paid even after a setting or a formula changes.
 */
export interface SheetRecord {
  /** also the Firebase key: letters and digits only */
  id: string;
  /** the title given in the export or reset window; may be empty */
  title: string;
  /** when it was put away, in milliseconds since 1970 */
  savedAt: number;
  basis: {
    minimumWage: number;
    lateNightWorkMultiplier: number;
    holidayAllowanceMinimumWorkTime: number;
    weeklyWorkingDays: number;
  };
  /** the 추가 수당 kinds that existed then, in their order */
  extraKinds?: { id: string; name: string; rate: number }[];
  rows: SheetRecordRow[];
  total: number;
}
