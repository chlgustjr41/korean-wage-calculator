import { ExtraPayBase } from "./ExtraPayItem";

export interface WorkerInfo {
  name: string;
  wage: number;
  weeklyHours: string[];
  dayNightHours: string[];
  /** monthly 공휴일 hours; the first 추가 수당 kind, kept in its original place */
  holidayHour: string[];
  /** monthly hours of the other 추가 수당 kinds, by kind id (v1.2) */
  extraHours?: Record<string, string>;
  /** kinds this worker is paid on a different base wage than the setting says, by kind id (v1.2) */
  extraBaseOverride?: Record<string, ExtraPayBase>;
}
