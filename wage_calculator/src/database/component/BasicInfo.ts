import { ExtraPayItem } from "./ExtraPayItem";

export interface BasicInfo {
  minimumWage: number;
  lateNightWorkMultiplier: number;
  holidayAllowanceMinimumWorkTime: number;
  weeklyWorkingDays: number;
  /** The kinds of 추가 수당 (v1.2). Missing on older accounts: then only 공휴일 exists, see lib/wage.ts. */
  extraPayItems?: ExtraPayItem[];
}
