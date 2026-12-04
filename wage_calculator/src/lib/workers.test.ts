import { BasicInfo } from "../database/component/BasicInfo";
import { WorkerField } from "../database/component/WorkerField";
import { WorkerInfo } from "../database/component/WorkerInfo";
import {
  asWorkerList,
  cleanFieldValues,
  createWorker,
  daysEmployed,
  deactivateWorker,
  DEFAULT_WORKER_FIELDS,
  editWorker,
  missingRequiredFields,
  moveItem,
  orderWorkers,
  reactivateWorker,
  wageTrend,
  withoutHours,
  withoutRemovedFields,
  workerFields,
} from "./workers";

const settings: BasicInfo = {
  minimumWage: 10320,
  lateNightWorkMultiplier: 1.5,
  holidayAllowanceMinimumWorkTime: 15,
  weeklyWorkingDays: 5,
};

const phone: WorkerField = { id: "phone", label: "전화번호", kind: "text" };
const license: WorkerField = { id: "f1", label: "보건증", kind: "check" };
const address: WorkerField = { id: "f2", label: "주소", kind: "text", required: true };

const DAY = 86_400_000;
const T0 = 1_800_000_000_000;

// Made-up people.
const old = (name: string, wage: number): WorkerInfo => ({
  name,
  wage,
  weeklyHours: ["", "20:00", "", "", "", ""],
  dayNightHours: ["20:00", ""],
  holidayHour: ["02:00"],
});

describe("custom worker fields", () => {
  it("starts with 전화번호 and no 계좌번호", () => {
    expect(workerFields(settings)).toEqual(DEFAULT_WORKER_FIELDS);
    expect(DEFAULT_WORKER_FIELDS.map((field) => field.label)).toEqual(["전화번호"]);
  });

  it("uses the saved list once 정보 설정 was saved, even when it is empty", () => {
    expect(workerFields({ ...settings, workerFieldsSet: true })).toEqual([]);
    expect(workerFields({ ...settings, workerFieldsSet: true, workerFields: [license] })).toEqual([license]);
  });

  it("reads a list Firebase returned as an object", () => {
    const stored = { 0: phone, 2: license } as unknown as WorkerField[];
    expect(workerFields({ ...settings, workerFieldsSet: true, workerFields: stored })).toEqual([phone, license]);
  });

  it("stores only filled text and ticked boxes of fields that exist", () => {
    const values = { phone: " 010-0000-0000 ", f1: false, f2: "  ", gone: "x" };
    expect(cleanFieldValues([phone, license, address], values)).toEqual({ phone: "010-0000-0000" });
    expect(cleanFieldValues([license], { f1: true })).toEqual({ f1: true });
  });

  it("names the required text fields that are empty", () => {
    expect(missingRequiredFields([phone, license, address], { phone: "1" })).toEqual([address]);
    expect(missingRequiredFields([phone, license, address], { f2: "서울" })).toEqual([]);
  });

  it("drops the values of removed fields", () => {
    const worker = { ...old("가람", 10320), fields: { phone: "1", f1: true } };
    expect(withoutRemovedFields(worker, [phone]).fields).toEqual({ phone: "1" });
    expect(withoutRemovedFields(worker, [phone, license])).toBe(worker);
  });
});

describe("worker record and its log", () => {
  it("adds a worker with an id, the time and an empty month", () => {
    const worker = createWorker({ name: " 가람 ", wage: 11000, fields: { phone: "010" } }, [phone], T0);
    expect(worker.name).toBe("가람");
    expect(worker.id).toMatch(/^w/);
    expect(worker.createdAt).toBe(T0);
    expect(worker.fields).toEqual({ phone: "010" });
    expect(worker.weeklyHours).toHaveLength(6);
    expect(worker.history).toEqual([{ at: T0, type: "added" }]);
  });

  it("logs each real change and keeps the hours", () => {
    const before = { ...old("가람", 10320), fields: { phone: "010" } };
    const after = editWorker(before, { name: "가람", wage: 11000, fields: { phone: "011", f1: true } }, [phone, license], T0);
    expect(after.wage).toBe(11000);
    expect(after.weeklyHours).toEqual(before.weeklyHours);
    expect(after.id).toBeDefined();
    expect(after.history).toEqual([
      { at: T0, type: "edited", field: "wage", label: "시급", from: "10320", to: "11000" },
      { at: T0, type: "edited", field: "phone", label: "전화번호", from: "010", to: "011" },
      { at: T0, type: "edited", field: "f1", label: "보건증", from: "", to: "예" },
    ]);
  });

  it("logs nothing when nothing changed", () => {
    const before = { ...old("가람", 10320), fields: { phone: "010" } };
    const after = editWorker(before, { name: "가람", wage: 10320, fields: { phone: "010" } }, [phone], T0);
    expect(after.history).toEqual([]);
  });

  it("deactivates and reactivates with timestamps", () => {
    const worker = createWorker({ name: "가람", wage: 10320, fields: {} }, [], T0);
    const left = deactivateWorker(worker, T0 + 90 * DAY);
    expect(left.deactivatedAt).toBe(T0 + 90 * DAY);
    expect(daysEmployed(left)).toBe(90);
    const back = reactivateWorker(left, T0 + 120 * DAY);
    expect(back.deactivatedAt).toBeUndefined();
    expect(back.id).toBe(worker.id);
    expect(back.history?.map((event) => event.type)).toEqual(["added", "deactivated", "reactivated"]);
  });

  it("does not know how long someone from before v1.4 worked", () => {
    expect(daysEmployed(deactivateWorker(old("가람", 10320), T0))).toBeNull();
  });

  it("clears the month of an archived worker", () => {
    const cleared = withoutHours({ ...old("가람", 10320), extraHours: { x1: "01:00" } });
    expect(cleared.weeklyHours.join("")).toBe("");
    expect(cleared.dayNightHours.join("")).toBe("");
    expect(cleared.holidayHour).toEqual([""]);
    expect(cleared.extraHours).toBeUndefined();
  });

  it("reads the wage trend from the log", () => {
    let worker = createWorker({ name: "가람", wage: 10000, fields: {} }, [], T0);
    worker = editWorker(worker, { name: "가람", wage: 10500, fields: {} }, [], T0 + DAY);
    worker = editWorker(worker, { name: "가람이", wage: 11000, fields: {} }, [], T0 + 2 * DAY);
    expect(wageTrend(worker)).toEqual([
      { at: T0, wage: 10000 },
      { at: T0 + DAY, wage: 10500 },
      { at: T0 + 2 * DAY, wage: 11000 },
    ]);
    expect(wageTrend(old("나래", 10320))).toEqual([{ at: null, wage: 10320 }]);
  });

  it("reads worker lists in every shape Firebase returns", () => {
    const a = old("가람", 1);
    expect(asWorkerList(undefined)).toEqual([]);
    expect(asWorkerList([a])).toEqual([a]);
    expect(asWorkerList({ 1: a })).toEqual([a]);
  });
});

describe("order on screen", () => {
  const workers = [old("다솜", 11000), old("가람", 10320), old("나래", 12000), old("라온", 11000)];

  it("keeps the saved order by default", () => {
    expect(orderWorkers(workers, "default").map((p) => p.index)).toEqual([0, 1, 2, 3]);
  });

  it("orders by name and by wage without touching the saved order", () => {
    expect(orderWorkers(workers, "name").map((p) => p.worker.name)).toEqual(["가람", "나래", "다솜", "라온"]);
    expect(orderWorkers(workers, "wage").map((p) => p.worker.name)).toEqual(["나래", "다솜", "라온", "가람"]);
    expect(workers.map((w) => w.name)).toEqual(["다솜", "가람", "나래", "라온"]);
  });

  it("moves one item", () => {
    expect(moveItem([0, 1, 2, 3], 0, 2)).toEqual([1, 2, 0, 3]);
    expect(moveItem([0, 1, 2, 3], 3, 0)).toEqual([3, 0, 1, 2]);
    const same = [0, 1];
    expect(moveItem(same, 1, 1)).toBe(same);
    expect(moveItem(same, 0, 5)).toBe(same);
  });
});
