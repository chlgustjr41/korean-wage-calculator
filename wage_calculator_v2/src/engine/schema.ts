import { z } from "zod";
import type { Config } from "./types";

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "HH:mm 형식이어야 합니다");
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "YYYY-MM-DD 형식이어야 합니다");
const dayType = z.string().min(1);
const rateBase = z.enum(["workerWage", "minimumWage"]);
const weekdayNumber = z.number().int().min(0).max(6);

export const conditionSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("timeOfDay"), from: hhmm, to: hhmm }),
  z.object({ kind: z.literal("dayType"), in: z.array(dayType).min(1) }),
  z.object({ kind: z.literal("weekday"), in: z.array(weekdayNumber).min(1) }),
  z.object({ kind: z.literal("beyondContractDaily") }),
  z.object({ kind: z.literal("beyondContractWeekly") }),
  z.object({ kind: z.literal("beyondHoursDaily"), hours: z.number().positive() }),
  z.object({ kind: z.literal("withinHoursDaily"), hours: z.number().positive() }),
  z.object({ kind: z.literal("beyondHoursWeekly"), hours: z.number().positive() }),
  z.object({ kind: z.literal("weeklyContractedHours"), op: z.enum([">=", "<"]), hours: z.number().min(0) }),
]);

const effectSchema = z.object({
  mode: z.enum(["multiplier", "addon"]),
  value: z.number().min(0),
  rateBase,
});

const ruleBase = {
  id: z.string().min(1),
  name: z.string().min(1),
  builtin: z.boolean(),
  description: z.string().optional(),
};

const segmentRuleFor = <C extends string>(category: C) =>
  z.object({ ...ruleBase, category: z.literal(category), conditions: z.array(conditionSchema), effect: effectSchema });

export const weeklyRestRuleSchema = z.object({
  ...ruleBase,
  category: z.literal("WEEKLY_REST"),
  basis: z.enum(["contracted", "actual"]),
  minWeeklyHours: z.number().min(0),
  requireAttendance: z.boolean(),
  requireEmployedThroughRestDay: z.boolean(),
  capHours: z.number().positive().nullable(),
  divisor: z.number().positive(),
  unitHours: z.number().positive(),
  rateBase,
  multiplier: z.number().min(0),
});

export const paidHolidayRuleSchema = z.object({
  ...ruleBase,
  category: z.literal("PAID_HOLIDAY"),
  dayTypes: z.array(dayType).min(1),
  requireScheduledDay: z.boolean(),
  minWeeklyContractedHours: z.number().min(0).nullable(),
  hoursBasis: z.enum(["contractedThatDay", "fixed"]),
  fixedHours: z.number().min(0).nullable(),
  rateBase,
  multiplier: z.number().min(0),
});

export const ruleSchema = z.discriminatedUnion("category", [
  segmentRuleFor("BASE"),
  segmentRuleFor("OVERTIME"),
  segmentRuleFor("NIGHT"),
  segmentRuleFor("HOLIDAY"),
  weeklyRestRuleSchema,
  paidHolidayRuleSchema,
]);

export const weekDefinitionSchema = z.object({
  mode: z.enum(["weekday", "date"]),
  startWeekday: weekdayNumber,
  startDayOfMonth: z.number().int().min(1).max(28),
  remainder: z.enum(["separate", "merge"]),
  monthAttribution: z.enum(["weekStart", "weekEnd", "majority"]),
  hourLimitWarning: z.number().positive().nullable(),
});

export const dayCalendarSchema = z.object({
  weekendWeekdays: z.array(weekdayNumber),
  overrides: z.record(isoDate, dayType),
  customTypes: z.array(z.object({ id: z.string().min(1), label: z.string().min(1), color: z.string().min(1) })),
});

export const configSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().optional(),
  builtin: z.boolean(),
  schemaVersion: z.literal(1),
  minimumWage: z.number().positive(),
  week: weekDefinitionSchema,
  calendar: dayCalendarSchema,
  rules: z.array(ruleSchema),
});

export const CONFIG_FORMAT = "wage-calculator-v2/config";

export const envelopeSchema = z.object({
  format: z.literal(CONFIG_FORMAT),
  schemaVersion: z.literal(1),
  exportedAt: z.string(),
  config: configSchema,
});

export type ParseResult = { ok: true; config: Config } | { ok: false; errors: string[] };

export function parseConfigFile(text: string): ParseResult {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, errors: ["JSON 파일이 아닙니다."] };
  }
  const result = envelopeSchema.safeParse(json);
  if (!result.success) {
    return {
      ok: false,
      errors: result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
    };
  }
  return { ok: true, config: result.data.config as Config };
}

export function serializeConfig(config: Config): string {
  return JSON.stringify({ format: CONFIG_FORMAT, schemaVersion: 1, exportedAt: new Date().toISOString(), config }, null, 2);
}
