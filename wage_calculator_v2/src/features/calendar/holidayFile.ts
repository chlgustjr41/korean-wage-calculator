import { z } from "zod";
import holidays2026 from "../../../presets/holidays/2026.json";

const schema = z.object({
  year: z.number().int(),
  days: z.record(z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.string().min(1)),
});

export type HolidayFile = z.infer<typeof schema>;

export const SHIPPED_HOLIDAY_FILES: HolidayFile[] = [holidays2026 as HolidayFile];

export function parseHolidayFile(text: string): { ok: true; file: HolidayFile } | { ok: false; errors: string[] } {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, errors: ["JSON 파일이 아닙니다."] };
  }
  const result = schema.safeParse(json);
  if (!result.success) return { ok: false, errors: result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) };
  return { ok: true, file: result.data };
}
