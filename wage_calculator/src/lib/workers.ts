/**
 * The worker list itself (v1.4): identity, custom fields, the order on screen,
 * the archive of people who left, and the log of what happened to each record.
 * Pure functions; the time is passed in so they can be tested.
 */
import { BasicInfo } from "../database/component/BasicInfo";
import { WorkerField } from "../database/component/WorkerField";
import { WorkerEvent, WorkerInfo } from "../database/component/WorkerInfo";
import { EMPTY_DAY_NIGHT_HOURS, EMPTY_HOLIDAY_HOUR, EMPTY_WEEKLY_HOURS, withoutExtraHours } from "./wage";

// ---- custom fields --------------------------------------------------------

export const MAX_WORKER_FIELDS = 8;
export const MAX_FIELD_LABEL = 12;

/**
 * What a new account starts with. No 계좌번호: bank account numbers call for encrypted
 * storage and more under Korean privacy rules, which this tool does not provide.
 */
export const DEFAULT_WORKER_FIELDS: WorkerField[] = [{ id: "phone", label: "전화번호", kind: "text" }];

/** The fields to ask for. Tolerates the object-with-gaps shape Firebase can return for a list. */
export const workerFields = (basicInfo: BasicInfo): WorkerField[] => {
  if (!basicInfo.workerFieldsSet) return DEFAULT_WORKER_FIELDS;
  const stored = basicInfo.workerFields;
  const list = Array.isArray(stored) ? stored : Object.values(stored ?? {});
  return (list as (WorkerField | null | undefined)[]).filter(
    (field): field is WorkerField => !!field && typeof field.id === "string" && typeof field.label === "string"
  );
};

const randomKey = (prefix: string) => `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
/** Keys safe in Firebase: no dots or slashes. */
export const newWorkerFieldId = (): string => randomKey("f");
export const newWorkerId = (): string => randomKey("w");

export type FieldValues = Record<string, string | boolean>;

/** A field's value as text, for lists and for the log. Empty text and unticked boxes are "". */
export const fieldText = (field: WorkerField, values: FieldValues | undefined): string => {
  const value = values?.[field.id];
  if (field.kind === "check") return value === true ? "예" : "";
  return typeof value === "string" ? value.trim() : "";
};

/** Only what is worth storing: filled text, ticked boxes, and only for fields that still exist. */
export const cleanFieldValues = (fields: WorkerField[], values: FieldValues | undefined): FieldValues => {
  const clean: FieldValues = {};
  fields.forEach((field) => {
    const value = values?.[field.id];
    if (field.kind === "check") {
      if (value === true) clean[field.id] = true;
    } else if (typeof value === "string" && value.trim()) {
      clean[field.id] = value.trim();
    }
  });
  return clean;
};

/** Required text fields that are still empty. */
export const missingRequiredFields = (fields: WorkerField[], values: FieldValues | undefined): WorkerField[] =>
  fields.filter((field) => field.kind === "text" && field.required && !fieldText(field, values));

/** After fields were removed in 정보 설정: what was typed into them leaves the worker too. */
export const withoutRemovedFields = (worker: WorkerInfo, fields: WorkerField[]): WorkerInfo => {
  if (!worker.fields) return worker;
  const kept: FieldValues = {};
  fields.forEach((field) => {
    if (worker.fields && field.id in worker.fields) kept[field.id] = worker.fields[field.id];
  });
  if (Object.keys(kept).length === Object.keys(worker.fields).length) return worker;
  return { ...worker, fields: kept };
};

// ---- the record and its log ----------------------------------------------

export interface WorkerDraft {
  name: string;
  wage: number;
  fields: FieldValues;
}

const logged = (worker: WorkerInfo, events: WorkerEvent[]): WorkerEvent[] => [...(worker.history ?? []), ...events];

/** Every worker changed from now on has an id. */
export const withWorkerId = (worker: WorkerInfo): WorkerInfo => (worker.id ? worker : { ...worker, id: newWorkerId() });

export const createWorker = (draft: WorkerDraft, fields: WorkerField[], now: number): WorkerInfo => ({
  id: newWorkerId(),
  name: draft.name.trim(),
  wage: draft.wage,
  weeklyHours: [...EMPTY_WEEKLY_HOURS],
  dayNightHours: [...EMPTY_DAY_NIGHT_HOURS],
  holidayHour: [...EMPTY_HOLIDAY_HOUR],
  fields: cleanFieldValues(fields, draft.fields),
  createdAt: now,
  history: [{ at: now, type: "added" }],
});

/** Changes name, wage and custom fields, and writes one log line per thing that really changed. */
export const editWorker = (worker: WorkerInfo, draft: WorkerDraft, fields: WorkerField[], now: number): WorkerInfo => {
  const name = draft.name.trim();
  const events: WorkerEvent[] = [];
  if (name !== worker.name) {
    events.push({ at: now, type: "edited", field: "name", label: "이름", from: worker.name, to: name });
  }
  if (draft.wage !== worker.wage) {
    events.push({ at: now, type: "edited", field: "wage", label: "시급", from: `${worker.wage}`, to: `${draft.wage}` });
  }
  fields.forEach((field) => {
    const from = fieldText(field, worker.fields);
    const to = fieldText(field, draft.fields);
    if (from !== to) events.push({ at: now, type: "edited", field: field.id, label: field.label, from, to });
  });
  // Values of fields that are not in the template any more are left as they are.
  const values = { ...(worker.fields ?? {}) };
  fields.forEach((field) => delete values[field.id]);
  return {
    ...withWorkerId(worker),
    name,
    wage: draft.wage,
    fields: { ...values, ...cleanFieldValues(fields, draft.fields) },
    history: events.length ? logged(worker, events) : worker.history ?? [],
  };
};

/** "Deleting" a worker: the record moves to the archive and says when it left. */
export const deactivateWorker = (worker: WorkerInfo, now: number): WorkerInfo => ({
  ...withWorkerId(worker),
  deactivatedAt: now,
  history: logged(worker, [{ at: now, type: "deactivated" }]),
});

/** Back from the archive, with everything it had. */
export const reactivateWorker = (worker: WorkerInfo, now: number): WorkerInfo => {
  const { deactivatedAt: _left, ...rest } = worker;
  return { ...withWorkerId(rest), history: logged(worker, [{ at: now, type: "reactivated" }]) };
};

/** For 초기화: a new month starts without hours, also for people in the archive. */
export const withoutHours = (worker: WorkerInfo): WorkerInfo => ({
  ...withoutExtraHours(worker),
  weeklyHours: [...EMPTY_WEEKLY_HOURS],
  dayNightHours: [...EMPTY_DAY_NIGHT_HOURS],
});

/** Firebase can hand a list back as an object, or not at all when it is empty. */
export const asWorkerList = (stored: unknown): WorkerInfo[] => {
  if (!stored) return [];
  const list = Array.isArray(stored) ? stored : Object.values(stored as Record<string, unknown>);
  return (list as (WorkerInfo | null | undefined)[]).filter((worker): worker is WorkerInfo => !!worker);
};

// ---- order on screen ------------------------------------------------------

export type WorkerOrder = "default" | "name" | "wage";

export interface Placed {
  worker: WorkerInfo;
  /** position in the saved (default) order */
  index: number;
}

/**
 * The list as shown. "default" is the saved order, which the timesheet also uses and which
 * the other two never change: they only decide what this screen shows.
 */
export const orderWorkers = (workers: WorkerInfo[], order: WorkerOrder): Placed[] => {
  const placed = workers.map((worker, index) => ({ worker, index }));
  if (order === "name") {
    return placed.sort((a, b) => a.worker.name.localeCompare(b.worker.name, "ko") || a.index - b.index);
  }
  if (order === "wage") {
    return placed.sort((a, b) => b.worker.wage - a.worker.wage || a.index - b.index);
  }
  return placed;
};

/** A list with one item moved to another position. */
export const moveItem = <T>(list: T[], from: number, to: number): T[] => {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
};

// ---- reading the log ------------------------------------------------------

export interface WagePoint {
  at: number | null;
  wage: number;
}

/**
 * The worker's wage over time, oldest first, from the log. The first point is the wage before
 * the first logged change (its date is known only for workers added from v1.4 on).
 */
export const wageTrend = (worker: WorkerInfo): WagePoint[] => {
  const changes = (worker.history ?? []).filter((event) => event.type === "edited" && event.field === "wage");
  if (changes.length === 0) return [{ at: worker.createdAt ?? null, wage: worker.wage }];
  const points: WagePoint[] = [{ at: worker.createdAt ?? null, wage: +(changes[0].from ?? 0) }];
  changes.forEach((event) => points.push({ at: event.at, wage: +(event.to ?? 0) }));
  return points;
};

/** Whole days someone was on the list, when both ends are known. */
export const daysEmployed = (worker: WorkerInfo): number | null =>
  worker.createdAt && worker.deactivatedAt
    ? Math.max(Math.round((worker.deactivatedAt - worker.createdAt) / 86_400_000), 0)
    : null;
