import { ExtraPayBase } from "./ExtraPayItem";

/** Something that happened to a worker's record, kept from v1.4 on. */
export interface WorkerEvent {
  /** when, in milliseconds since 1970 */
  at: number;
  type: "added" | "deactivated" | "reactivated" | "edited";
  /** for "edited": what changed, "name", "wage" or a custom field's id */
  field?: string;
  /** for "edited": the field's label at that time, so the log still reads after a field is renamed or removed */
  label?: string;
  from?: string;
  to?: string;
}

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
  /** stable identity (v1.4). Missing on workers made before; given the next time the worker is changed. */
  id?: string;
  /** values of the custom fields set up in 정보 설정, by field id (v1.4) */
  fields?: Record<string, string | boolean>;
  /** when the worker was added (v1.4). Missing on workers made before. */
  createdAt?: number;
  /** only on a worker in the archive: when the worker was deactivated */
  deactivatedAt?: number;
  /** added, deactivated, reactivated and every change of name, wage or custom field (v1.4) */
  history?: WorkerEvent[];
}
