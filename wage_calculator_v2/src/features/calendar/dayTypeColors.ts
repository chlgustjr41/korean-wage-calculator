import type { CustomDayType, DayType } from "@/engine";

export const FIXED_DAY_TYPE_COLORS: Record<string, string> = {
  weekday: "transparent",
  weekend: "#9ca3af",
  holiday: "#dc2626",
  laborday: "#ea580c",
  restday: "#16a34a",
};

export function colorFor(type: DayType, customTypes: CustomDayType[]): string {
  return FIXED_DAY_TYPE_COLORS[type] ?? customTypes.find((c) => c.id === type)?.color ?? "#2563eb";
}
