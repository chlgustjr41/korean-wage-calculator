import { describe, expect, it } from "vitest";
import { defaultRule, ruleWithCategory } from "../defaults";
import type { SegmentRule } from "@/engine";

describe("ruleWithCategory", () => {
  it("gives an untouched default the new category's default conditions", () => {
    const r = ruleWithCategory(defaultRule("NIGHT", { id: "x", name: "n" }), "HOLIDAY") as SegmentRule;
    expect(r.category).toBe("HOLIDAY");
    expect(r.id).toBe("x");
    expect(r.conditions).toEqual([{ kind: "dayType", in: ["holiday"] }]);
    expect(r.effect.mode).toBe("multiplier");
  });
  it("keeps an edited segment rule's conditions and effect", () => {
    const edited = { ...(defaultRule("NIGHT") as SegmentRule), conditions: [{ kind: "timeOfDay", from: "20:00", to: "23:00" } as const] };
    const r = ruleWithCategory(edited, "HOLIDAY") as SegmentRule;
    expect(r.conditions).toEqual(edited.conditions);
  });
});
