import { BasicInfo } from "../database/component/BasicInfo";
import { WorkerInfo } from "../database/component/WorkerInfo";
import { ExtraPayItem } from "../database/component/ExtraPayItem";
import {
  checkExtraHours,
  DEFAULT_HOLIDAY_ITEM,
  extraBase,
  extraHours,
  extraPay,
  extraPayItems,
  hasExtraBaseOverride,
  withExtraBase,
  withExtraHours,
  withoutExtraHours,
  withoutExtraItem,
  checkTotals,
  dayNightWage,
  extraPayTotal,
  formatHours,
  grandTotal,
  holidayAllowance,
  holidayAllowanceHours,
  timeToHours,
  toTimeString,
  workerTotal,
} from "./wage";

const basicInfo: BasicInfo = {
  minimumWage: 10320,
  lateNightWorkMultiplier: 1.5,
  holidayAllowanceMinimumWorkTime: 15,
  weeklyWorkingDays: 5,
};

const worker = (overrides: Partial<WorkerInfo>): WorkerInfo => ({
  name: "테스트",
  wage: 10320,
  weeklyHours: ["", "", "", "", "", ""],
  dayNightHours: ["", ""],
  holidayHour: [""],
  ...overrides,
});

// --- The original formulas, copied from CalculateWageButton.tsx, as the reference. ---
const convertTimeStringtoNumber = (timeString: string): number => {
  let totalHour = 0;
  if (timeString !== "") {
    totalHour += +timeString.split(":")[0];
    totalHour += +timeString.split(":")[1] / 60;
  }
  return totalHour;
};
const originalHolidayHours = (w: WorkerInfo) => {
  let total = 0;
  w.weeklyHours.forEach((weeklyHour) => {
    if (convertTimeStringtoNumber(weeklyHour) >= basicInfo.holidayAllowanceMinimumWorkTime) {
      total += convertTimeStringtoNumber(weeklyHour) / basicInfo.weeklyWorkingDays;
    }
  });
  return total;
};
const originalDayNightWage = (w: WorkerInfo) =>
  convertTimeStringtoNumber(w.dayNightHours[0]) * w.wage +
  convertTimeStringtoNumber(w.dayNightHours[1]) * basicInfo.minimumWage * basicInfo.lateNightWorkMultiplier;

const samples: WorkerInfo[] = [
  worker({ name: "A", weeklyHours: ["16:00", "20:30", "18:00", "15:30", "08:00", ""], dayNightHours: ["60:00", "18:00"] }),
  worker({ name: "B", wage: 11000, weeklyHours: ["12:00", "14:30", "22:00", "20:00", "10:00", ""], dayNightHours: ["70:00", "08:00"] }),
  worker({ name: "C", weeklyHours: ["24:00", "24:00", "24:00", "24:00", "16:00", ""], dayNightHours: ["112:00", "00:00"] }),
  worker({ name: "D", wage: 10500 }),
  worker({ name: "E", weeklyHours: ["09:05", "14:55", "15:00", "09:00", "", ""], dayNightHours: ["36:00", "12:00"], holidayHour: ["08:00"] }),
];

describe("wage formulas match the original calculator", () => {
  it.each(samples.map((s) => [s.name, s] as const))("worker %s", (_name, sample) => {
    expect(holidayAllowanceHours(sample, basicInfo)).toBe(originalHolidayHours(sample));
    expect(dayNightWage(sample, basicInfo)).toBe(originalDayNightWage(sample));
    expect(holidayAllowance(sample, basicInfo)).toBe(originalHolidayHours(sample) * basicInfo.minimumWage);
    // The total is the original two parts plus the extra allowances added in v1.1.
    expect(workerTotal(sample, basicInfo)).toBe(
      originalDayNightWage(sample) + originalHolidayHours(sample) * basicInfo.minimumWage + extraPayTotal(sample, basicInfo)
    );
  });

  it("gives the known amounts for a worked example", () => {
    const a = samples[0];
    expect(holidayAllowanceHours(a, basicInfo)).toBeCloseTo(14, 10);
    expect(dayNightWage(a, basicInfo)).toBeCloseTo(897840, 6);
    expect(holidayAllowance(a, basicInfo)).toBeCloseTo(144480, 6);
    expect(grandTotal(samples.slice(0, 3), basicInfo)).toBeCloseTo(1042320 + 980528 + 1387008, 4);
  });

  it("a week exactly at the minimum earns allowance, one minute less does not", () => {
    expect(holidayAllowanceHours(worker({ weeklyHours: ["15:00", "", "", "", "", ""] }), basicInfo)).toBe(3);
    expect(holidayAllowanceHours(worker({ weeklyHours: ["14:59", "", "", "", "", ""] }), basicInfo)).toBe(0);
  });
});

const holiday = DEFAULT_HOLIDAY_ITEM;

describe("추가 수당 with only 공휴일 (as in v1.1)", () => {
  it("has 공휴일 at 1.5 times the minimum wage when nothing is saved", () => {
    expect(extraPayItems(basicInfo)).toEqual([{ id: "holiday", name: "공휴일", rate: 1.5, base: "minimum" }]);
  });
  it("adds half of minimum wage per holiday hour (1.5x, of which 1x is already in day/night pay)", () => {
    const e = samples[4]; // 8:00 of holiday work
    expect(extraPay(e, holiday, basicInfo)).toBe(8 * 10320 * 0.5);
    expect(extraPayTotal(e, basicInfo)).toBe(41280);
  });
  it("uses minimum wage even when the worker earns more", () => {
    const paidMore = worker({ wage: 12000, holidayHour: ["04:30"] });
    expect(extraPay(paidMore, holiday, basicInfo)).toBe(4.5 * 10320 * 0.5);
  });
  it("is zero when no holiday hours are entered or the field is missing", () => {
    expect(extraPayTotal(samples[0], basicInfo)).toBe(0);
    expect(extraPayTotal({ ...samples[0], holidayHour: undefined as any }, basicInfo)).toBe(0);
  });
  it("does not change the left and right totals check", () => {
    expect(checkTotals(samples[4]).status).toBe("match");
  });
});

describe("custom 추가 수당 kinds", () => {
  const overtime: ExtraPayItem = { id: "xovertime", name: "연장", rate: 2, base: "worker" };
  const withKinds: BasicInfo = { ...basicInfo, extraPayItems: [{ ...holiday, rate: 2 }, overtime] };
  const person = withExtraHours(worker({ wage: 12000, holidayHour: ["02:00"] }), overtime, "03:30");

  it("keeps 공휴일 first with its edited rate, followed by the user's kinds", () => {
    expect(extraPayItems(withKinds).map((item) => [item.id, item.rate])).toEqual([["holiday", 2], ["xovertime", 2]]);
    // A list saved without 공휴일 still has it, at its default.
    expect(extraPayItems({ ...basicInfo, extraPayItems: [overtime] })[0]).toEqual(holiday);
    // Firebase hands back a list with gaps as an object.
    expect(extraPayItems({ ...basicInfo, extraPayItems: { 1: overtime } as any }).map((item) => item.id)).toEqual(["holiday", "xovertime"]);
  });
  it("stores 공휴일 hours where they always were and the other kinds by id", () => {
    expect(person.holidayHour).toEqual(["02:00"]);
    expect(person.extraHours).toEqual({ xovertime: "03:30" });
    expect(extraHours(person, overtime)).toBe("03:30");
    expect(withExtraHours(person, overtime, "").extraHours).toEqual({});
  });
  it("pays each kind on its own base wage and sums them", () => {
    expect(extraPay(person, extraPayItems(withKinds)[0], withKinds)).toBe(2 * 10320 * 1); // 공휴일 at 2x, minimum wage
    expect(extraPay(person, overtime, withKinds)).toBe(3.5 * 12000 * 1); // 연장 at 2x, own wage
    expect(extraPayTotal(person, withKinds)).toBe(20640 + 42000);
    expect(workerTotal(person, withKinds)).toBe(dayNightWage(person, withKinds) + holidayAllowance(person, withKinds) + 62640);
  });
  it("lets one worker use the other base wage, and stores it only while it differs from the setting", () => {
    const switched = withExtraBase(person, overtime, "minimum");
    expect(extraBase(switched, overtime)).toBe("minimum");
    expect(hasExtraBaseOverride(switched, overtime)).toBe(true);
    expect(extraPay(switched, overtime, withKinds)).toBe(3.5 * 10320 * 1);
    const back = withExtraBase(switched, overtime, "worker");
    expect(back.extraBaseOverride).toEqual({});
    expect(hasExtraBaseOverride(back, overtime)).toBe(false);
  });
  it("never pays a negative amount for a rate below 1", () => {
    expect(extraPay(person, { ...overtime, rate: 0.5 }, withKinds)).toBe(0);
  });
  it("초기화 clears every kind's hours but keeps the worker's base wage choice", () => {
    const cleared = withoutExtraHours(withExtraBase(person, overtime, "minimum"));
    expect(cleared.holidayHour).toEqual([""]);
    expect(cleared.extraHours).toBeUndefined();
    expect(cleared.extraBaseOverride).toEqual({ xovertime: "minimum" });
    expect(extraPayTotal(cleared, withKinds)).toBe(0);
  });
  it("accepts 추가 수당 hours up to the weekly totals and flags anything above", () => {
    const base = worker({ weeklyHours: ["08:00", "02:00", "", "", "", ""], dayNightHours: ["10:00", ""] });
    const within = withExtraHours({ ...base, holidayHour: ["06:30"] }, overtime, "03:30"); // 10:00 of 10:00
    expect(checkExtraHours(within, withKinds)).toEqual({ total: 10, limit: 10, over: 0, exceeds: false });
    const above = withExtraHours({ ...base, holidayHour: ["06:30"] }, overtime, "03:35"); // five minutes too many
    const check = checkExtraHours(above, withKinds);
    expect(check.exceeds).toBe(true);
    expect(check.over).toBeCloseTo(5 / 60);
  });
  it("flags 추가 수당 hours when no weekly hours are entered at all", () => {
    expect(checkExtraHours(worker({ holidayHour: ["00:05"] }), basicInfo).exceeds).toBe(true);
    expect(checkExtraHours(worker({}), basicInfo).exceeds).toBe(false);
  });
  it("deleting a kind removes its hours and base wage choice from a worker", () => {
    const stripped = withoutExtraItem(withExtraBase(person, overtime, "minimum"), overtime.id);
    expect(stripped.extraHours).toEqual({});
    expect(stripped.extraBaseOverride).toEqual({});
    expect(stripped.holidayHour).toEqual(["02:00"]);
  });
});

describe("left and right totals check", () => {
  it("matches when equal", () => {
    expect(checkTotals(samples[0]).status).toBe("match");
  });
  it("flags a 30 minute gap and says which side is larger", () => {
    const check = checkTotals(samples[1]);
    expect(check.status).toBe("mismatch");
    expect(check.difference).toBeCloseTo(0.5, 10);
  });
  it("tolerates less than a quarter hour, like the original", () => {
    const tenMinutes = worker({ weeklyHours: ["10:10", "", "", "", "", ""], dayNightHours: ["10:00", ""] });
    const fifteenMinutes = worker({ weeklyHours: ["10:15", "", "", "", "", ""], dayNightHours: ["10:00", ""] });
    expect(checkTotals(tenMinutes).status).toBe("match");
    expect(checkTotals(fifteenMinutes).status).toBe("mismatch");
  });
  it("reports a worker with nothing entered as empty", () => {
    expect(checkTotals(samples[3]).status).toBe("empty");
  });
});

describe("time helpers", () => {
  it("round-trips stored strings", () => {
    expect(toTimeString(7, 5)).toBe("07:05");
    expect(toTimeString(112, 0)).toBe("112:00");
    expect(timeToHours("07:30")).toBe(7.5);
    expect(timeToHours("")).toBe(0);
    expect(formatHours(78.5)).toBe("78:30");
  });
});
