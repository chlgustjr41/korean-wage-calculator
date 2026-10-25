import { describe, expect, it } from "vitest";
import { describeCondition, describeRule, dayTypeLabel } from "../describeRule";
import { HOLIDAY_WITHIN8_RULE, NIGHT_RULE, PAID_PUBLIC_HOLIDAY_RULE, WEEKLY_REST_LEGAL_RULE } from "@/engine";

describe("describeRule", () => {
  it("segment rules list conditions and the effect", () => {
    expect(describeRule(NIGHT_RULE)).toBe("22:00~06:00 → 시급 × 0.5 가산");
    expect(describeRule(HOLIDAY_WITHIN8_RULE)).toBe("공휴일·주휴일, 주 소정근로 15시간 이상, 하루 8시간 이내 → 시급 × 1.5");
  });
  it("weekly rest and paid holiday rules render their formula", () => {
    expect(describeRule(WEEKLY_REST_LEGAL_RULE)).toBe("소정근로 15시간 이상·개근·주휴일까지 재직 → min(주 시간, 40) ÷ 40 × 8시간 × 시급 × 1");
    expect(describeRule(PAID_PUBLIC_HOLIDAY_RULE)).toBe("공휴일이 소정근로일이면(주 15시간 이상) 그날 계약시간 × 시급 × 1");
  });
  it("describes each condition kind", () => {
    expect(describeCondition({ kind: "beyondContractDaily" }, [])).toBe("일 소정근로 초과");
    expect(describeCondition({ kind: "weekday", in: [0, 6] }, [])).toBe("일·토요일");
    expect(describeCondition({ kind: "dayType", in: ["custom1"] }, [{ id: "custom1", label: "행사일", color: "#000" }])).toBe("행사일");
    expect(dayTypeLabel("restday", [])).toBe("주휴일");
  });
});
