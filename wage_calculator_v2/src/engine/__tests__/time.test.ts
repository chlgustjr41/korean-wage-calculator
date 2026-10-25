import { describe, expect, it } from "vitest";
import { DAY, minutesOfDay, toMinutes, toClock } from "../time";

describe("time", () => {
  it("converts HH:mm to minutes", () => {
    expect(toMinutes("00:00")).toBe(0);
    expect(toMinutes("09:30")).toBe(570);
    expect(toMinutes("23:59")).toBe(1439);
  });
  it("wraps absolute minutes to the clock", () => {
    expect(minutesOfDay(1500)).toBe(60);
    expect(minutesOfDay(DAY)).toBe(0);
    expect(toClock(1500)).toBe("01:00");
    expect(toClock(570)).toBe("09:30");
  });
});
