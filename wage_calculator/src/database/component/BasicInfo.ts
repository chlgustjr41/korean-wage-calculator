import { ExtraPayItem } from "./ExtraPayItem";
import { WorkerField } from "./WorkerField";

export interface BasicInfo {
  minimumWage: number;
  lateNightWorkMultiplier: number;
  holidayAllowanceMinimumWorkTime: number;
  weeklyWorkingDays: number;
  /** The kinds of 추가 수당 (v1.2). Missing on older accounts: then only 공휴일 exists, see lib/wage.ts. */
  extraPayItems?: ExtraPayItem[];
  /** The custom worker fields (v1.4), see lib/workers.ts. */
  workerFields?: WorkerField[];
  /** True once 정보 설정 has been saved. An empty list cannot be stored, so this tells "no fields" from "never set". */
  workerFieldsSet?: boolean;
}
