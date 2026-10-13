# Advanced Wage Calculator, Plan 3 of 3: Rule Builder, Calendar, Schedule, Payroll

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Finish the app: the single-screen rule builder with condition editor, weekly-rest and paid-holiday forms, inline day-type calendar with holiday loading and a live preview; the schedule page with week overlays, shift dialog and fill-from-contract; and the payroll page with per-worker breakdown and Excel export.

**Architecture:** Every screen reads through `src/data/hooks` and computes money only through `calculateMonth`. The rule builder edits a `Rule` draft plus a `DayCalendar` draft for the target config and saves to the library, the config, or both. The schedule page derives the pay period from the active config and draws week bands from it. The payroll page is a thin view over `MonthlyPayResult`.

**Tech Stack:** as Plans 1 and 2, plus `write-excel-file` for the export.

Prerequisite: Plans 1 and 2 complete. Branch `feature/advanced-wage-calculator`. Commands run from `advanced_wage_calculator/`.

---

## File map for this plan

| File | Responsibility |
|---|---|
| `src/features/calendar/dayTypeColors.ts` | Color per day type. |
| `src/features/calendar/holidayFile.ts` | Parse a holiday JSON file; the shipped 2026 file. |
| `src/features/calendar/DayTypeCalendar.tsx` | Month view for marking day types, legend, custom types, load holidays. |
| `src/features/rules/defaults.ts` | Default rule per category, default condition per kind, category conversion. |
| `src/features/rules/preview.ts` | Build the sample input for the preview; pure, tested. |
| `src/features/rules/ConditionEditor.tsx`, `EffectEditor.tsx`, `WeeklyRestForm.tsx`, `PaidHolidayForm.tsx`, `RulePreview.tsx`, `RuleBuilderPage.tsx` | The rule screen. |
| `src/features/schedule/shiftUtils.ts` | Overlap check, fill-from-contract; pure, tested. |
| `src/features/schedule/MonthGrid.tsx`, `WeekSummary.tsx`, `ShiftDialog.tsx`, `SchedulePage.tsx` | The schedule screen. |
| `src/features/payroll/exportExcel.ts`, `WorkerBreakdown.tsx`, `PayrollPage.tsx` | The payroll screen. |
| `src/App.tsx` | Replace the three placeholders. |

---

### Task 1: Day-type colors, holiday files, and the calendar component

**Files:**
- Create: `advanced_wage_calculator/src/features/calendar/dayTypeColors.ts`
- Create: `advanced_wage_calculator/src/features/calendar/holidayFile.ts`
- Create: `advanced_wage_calculator/src/features/calendar/DayTypeCalendar.tsx`
- Test: `advanced_wage_calculator/src/features/calendar/__tests__/holidayFile.test.ts`

- [ ] **Step 1: Write the failing holidayFile test**

```ts
import { describe, expect, it } from "vitest";
import { parseHolidayFile, SHIPPED_HOLIDAY_FILES } from "../holidayFile";

describe("holidayFile", () => {
  it("ships 2026", () => {
    expect(SHIPPED_HOLIDAY_FILES.map((f) => f.year)).toEqual([2026]);
    expect(SHIPPED_HOLIDAY_FILES[0].days["2026-05-01"]).toBe("laborday");
  });
  it("parses a valid file and rejects a bad one", () => {
    const ok = parseHolidayFile(JSON.stringify({ year: 2027, days: { "2027-01-01": "holiday" } }));
    expect(ok.ok && ok.file.days["2027-01-01"]).toBe("holiday");
    expect(parseHolidayFile(JSON.stringify({ days: { "x": "holiday" } })).ok).toBe(false);
    expect(parseHolidayFile("nope").ok).toBe(false);
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/features/calendar/__tests__/holidayFile.test.ts`
Expected: FAIL, cannot find module `../holidayFile`.

- [ ] **Step 3: Write dayTypeColors.ts and holidayFile.ts**

`dayTypeColors.ts`:

```ts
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
```

`holidayFile.ts`:

```ts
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
```

- [ ] **Step 4: Write DayTypeCalendar.tsx**

```tsx
import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FIXED_DAY_TYPES, resolveDayType, type DayCalendar, type DayType } from "@/engine";
import { dayTypeLabel } from "@/lib/describeRule";
import { newId } from "@/lib/ids";
import { cn } from "@/lib/utils";
import { colorFor } from "./dayTypeColors";
import { parseHolidayFile, SHIPPED_HOLIDAY_FILES } from "./holidayFile";

interface Props {
  calendar: DayCalendar;
  onChange: (next: DayCalendar) => void;
  initialYear?: number;
  initialMonth?: number;
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

function pad(n: number) {
  return String(n).padStart(2, "0");
}

export default function DayTypeCalendar({ calendar, onChange, initialYear, initialMonth }: Props) {
  const today = new Date();
  const [year, setYear] = useState(initialYear ?? today.getFullYear());
  const [month, setMonth] = useState(initialMonth ?? today.getMonth() + 1);
  const [brush, setBrush] = useState<DayType | "auto">("holiday");
  const [newLabel, setNewLabel] = useState("");
  const [newColor, setNewColor] = useState("#2563eb");
  const fileInput = useRef<HTMLInputElement>(null);

  const markable = (FIXED_DAY_TYPES.filter((t) => t !== "restday") as DayType[]).concat(calendar.customTypes.map((c) => c.id));

  const prev = () => (month === 1 ? (setYear(year - 1), setMonth(12)) : setMonth(month - 1));
  const next = () => (month === 12 ? (setYear(year + 1), setMonth(1)) : setMonth(month + 1));

  const firstWeekday = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const cells: (string | null)[] = [...Array(firstWeekday).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => `${year}-${pad(month)}-${pad(i + 1)}`)];

  const paint = (date: string) => {
    const overrides = { ...calendar.overrides };
    if (brush === "auto") delete overrides[date];
    else overrides[date] = brush;
    onChange({ ...calendar, overrides });
  };

  const toggleWeekend = (wd: number) => {
    const set = new Set(calendar.weekendWeekdays);
    set.has(wd) ? set.delete(wd) : set.add(wd);
    onChange({ ...calendar, weekendWeekdays: [...set].sort() });
  };

  const load = (days: Record<string, string>, label: string) => {
    onChange({ ...calendar, overrides: { ...calendar.overrides, ...days } });
    toast.success(`${label} ${Object.keys(days).length}일을 불러왔습니다.`);
  };

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const result = parseHolidayFile(await file.text());
    if (!result.ok) { toast.error(result.errors.join("\n")); return; }
    load(result.file.days, `${result.file.year}년 파일`);
  };

  const addCustom = () => {
    if (!newLabel.trim()) return;
    onChange({ ...calendar, customTypes: [...calendar.customTypes, { id: newId(), label: newLabel.trim(), color: newColor }] });
    setNewLabel("");
  };

  const removeCustom = (id: string) => {
    const overrides = Object.fromEntries(Object.entries(calendar.overrides).filter(([, t]) => t !== id));
    onChange({ ...calendar, overrides, customTypes: calendar.customTypes.filter((c) => c.id !== id) });
  };

  return (
    <div className="flex flex-col gap-3 bg-white rounded-md border p-3">
      <div className="flex items-center justify-between">
        <Button size="icon" variant="ghost" onClick={prev} aria-label="이전 달"><ChevronLeft className="h-4 w-4" /></Button>
        <span className="font-medium">{year}년 {month}월</span>
        <Button size="icon" variant="ghost" onClick={next} aria-label="다음 달"><ChevronRight className="h-4 w-4" /></Button>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-muted-foreground">칠할 유형:</span>
        <button type="button" onClick={() => setBrush("auto")} className={cn("px-2 py-1 rounded border", brush === "auto" && "ring-2 ring-green-600")}>자동(지정 해제)</button>
        {markable.map((t) => (
          <button key={t} type="button" onClick={() => setBrush(t)} className={cn("px-2 py-1 rounded border flex items-center gap-1", brush === t && "ring-2 ring-green-600")}>
            <span className="inline-block w-3 h-3 rounded-sm border" style={{ background: colorFor(t, calendar.customTypes) }} />
            {dayTypeLabel(t, calendar.customTypes)}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-xs">
        {WEEKDAYS.map((w, wd) => (
          <button key={w} type="button" onClick={() => toggleWeekend(wd)} title="클릭하면 주말 요일을 켜고 끕니다"
            className={cn("py-1 rounded", calendar.weekendWeekdays.includes(wd) ? "bg-gray-200 font-semibold" : "text-muted-foreground")}>
            {w}
          </button>
        ))}
        {cells.map((date, i) => {
          if (!date) return <div key={`e${i}`} />;
          const type = resolveDayType(calendar, null, date);
          const overridden = date in calendar.overrides;
          return (
            <button key={date} type="button" onClick={() => paint(date)}
              className={cn("h-10 rounded border flex flex-col items-center justify-center", overridden ? "border-gray-400" : "border-gray-100")}
              title={dayTypeLabel(type, calendar.customTypes)}>
              <span>{Number(date.slice(8))}</span>
              {type !== "weekday" && <span className="w-6 h-1 rounded" style={{ background: colorFor(type, calendar.customTypes) }} />}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        {SHIPPED_HOLIDAY_FILES.map((f) => (
          <Button key={f.year} size="sm" variant="outline" onClick={() => load(f.days, `${f.year}년 공휴일`)}>{f.year}년 공휴일 불러오기</Button>
        ))}
        <input ref={fileInput} type="file" accept=".json" className="hidden" onChange={onFile} />
        <Button size="sm" variant="outline" onClick={() => fileInput.current?.click()}>파일에서 불러오기</Button>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-muted-foreground">사용자 유형:</span>
        {calendar.customTypes.map((c) => (
          <span key={c.id} className="flex items-center gap-1 px-2 py-1 rounded border">
            <span className="inline-block w-3 h-3 rounded-sm" style={{ background: c.color }} />{c.label}
            <button type="button" className="text-destructive ml-1" onClick={() => removeCustom(c.id)} aria-label="삭제">×</button>
          </span>
        ))}
        <Input className="w-28 h-8" placeholder="유형 이름" value={newLabel} onChange={(e) => setNewLabel(e.target.value)} />
        <input type="color" value={newColor} onChange={(e) => setNewColor(e.target.value)} className="h-8 w-10 p-0 border rounded" aria-label="색" />
        <Button size="sm" variant="outline" onClick={addCustom}>유형 추가</Button>
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Run the test, typecheck, commit**

Run: `npx vitest run src/features/calendar && npm run typecheck`
Expected: PASS (2 tests), clean.

```bash
git add advanced_wage_calculator/src/features/calendar
git commit -m "feat(advanced): day-type calendar with holiday loading

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 2: Rule defaults and preview input

**Files:**
- Create: `advanced_wage_calculator/src/features/rules/defaults.ts`
- Create: `advanced_wage_calculator/src/features/rules/preview.ts`
- Test: `advanced_wage_calculator/src/features/rules/__tests__/preview.test.ts`

- [ ] **Step 1: Write defaults.ts**

```ts
import type { Condition, Rule, RuleCategory, SegmentRule } from "@/engine";
import { newId } from "@/lib/ids";

export function defaultCondition(kind: Condition["kind"]): Condition {
  switch (kind) {
    case "timeOfDay": return { kind, from: "22:00", to: "06:00" };
    case "dayType": return { kind, in: ["holiday"] };
    case "weekday": return { kind, in: [0] };
    case "beyondContractDaily": return { kind };
    case "beyondContractWeekly": return { kind };
    case "beyondHoursDaily": return { kind, hours: 8 };
    case "withinHoursDaily": return { kind, hours: 8 };
    case "beyondHoursWeekly": return { kind, hours: 40 };
    case "weeklyContractedHours": return { kind, op: ">=", hours: 15 };
  }
}

export const CONDITION_KINDS: { kind: Condition["kind"]; label: string }[] = [
  { kind: "timeOfDay", label: "시간대" },
  { kind: "dayType", label: "날짜 유형" },
  { kind: "weekday", label: "요일" },
  { kind: "beyondContractDaily", label: "일 소정근로 초과" },
  { kind: "beyondContractWeekly", label: "주 소정근로 초과" },
  { kind: "beyondHoursDaily", label: "하루 N시간 초과" },
  { kind: "withinHoursDaily", label: "하루 N시간 이내" },
  { kind: "beyondHoursWeekly", label: "주 N시간 초과" },
  { kind: "weeklyContractedHours", label: "주 소정근로시간 조건" },
];

const SEGMENT_DEFAULTS: Record<"BASE" | "OVERTIME" | "NIGHT" | "HOLIDAY", Pick<SegmentRule, "conditions" | "effect">> = {
  BASE: { conditions: [], effect: { mode: "multiplier", value: 1, rateBase: "workerWage" } },
  OVERTIME: { conditions: [{ kind: "beyondContractDaily" }], effect: { mode: "multiplier", value: 1.5, rateBase: "workerWage" } },
  NIGHT: { conditions: [{ kind: "timeOfDay", from: "22:00", to: "06:00" }], effect: { mode: "addon", value: 0.5, rateBase: "workerWage" } },
  HOLIDAY: { conditions: [{ kind: "dayType", in: ["holiday"] }], effect: { mode: "multiplier", value: 1.5, rateBase: "workerWage" } },
};

/** A fresh rule of the category, keeping id, name and description from `base` when given. */
export function defaultRule(category: RuleCategory, base?: Partial<Pick<Rule, "id" | "name" | "description">>): Rule {
  const common = { id: base?.id ?? newId(), name: base?.name ?? "", builtin: false, description: base?.description };
  switch (category) {
    case "WEEKLY_REST":
      return { ...common, category, basis: "contracted", minWeeklyHours: 15, requireAttendance: true, requireEmployedThroughRestDay: true, capHours: 40, divisor: 40, unitHours: 8, rateBase: "workerWage", multiplier: 1 };
    case "PAID_HOLIDAY":
      return { ...common, category, dayTypes: ["holiday"], requireScheduledDay: true, minWeeklyContractedHours: 15, hoursBasis: "contractedThatDay", fixedHours: null, rateBase: "workerWage", multiplier: 1 };
    default:
      return { ...common, category, ...SEGMENT_DEFAULTS[category] };
  }
}

export function ruleWithCategory(rule: Rule, category: RuleCategory): Rule {
  if (rule.category === category) return rule;
  const isSeg = (c: RuleCategory) => c === "BASE" || c === "OVERTIME" || c === "NIGHT" || c === "HOLIDAY";
  if (isSeg(rule.category) && isSeg(category)) return { ...(rule as SegmentRule), category: category as SegmentRule["category"] };
  return defaultRule(category, rule);
}
```

- [ ] **Step 2: Write the failing preview test**

```ts
import { describe, expect, it } from "vitest";
import { buildPreviewInput, type PreviewSample } from "../preview";
import { NIGHT_RULE, WEEKLY_REST_LEGAL_RULE, calculateMonth } from "@/engine";

const sample: PreviewSample = {
  hourlyWage: 10000, weeklyContractedHours: 20, contractedHoursThatDay: 5,
  date: "2026-10-05", start: "18:00", end: "24:00", breakMinutes: 0, dayType: "weekday",
};

describe("buildPreviewInput", () => {
  it("runs a night add-on on the sample shift", () => {
    const r = calculateMonth(buildPreviewInput(NIGHT_RULE, sample, 10320));
    const w = r.workers[0];
    expect(w.hours.BASE).toBe(6);
    expect(w.hours.NIGHT).toBe(2);
    expect(w.totals.NIGHT).toBe(2 * 0.5 * 10000);
  });
  it("gives the weekly-rest rule a fully attended week", () => {
    const r = calculateMonth(buildPreviewInput(WEEKLY_REST_LEGAL_RULE, sample, 10320));
    expect(r.workers[0].totals.WEEKLY_REST).toBeCloseTo((20 / 40) * 8 * 10000, 6);
  });
  it("marks the sample date with the chosen day type", () => {
    const input = buildPreviewInput(NIGHT_RULE, { ...sample, dayType: "holiday" }, 10320);
    expect(input.config.calendar.overrides["2026-10-05"]).toBe("holiday");
    const rest = buildPreviewInput(NIGHT_RULE, { ...sample, dayType: "restday" }, 10320);
    expect(rest.workers[0].restWeekday).toBe(1);
  });
});
```

- [ ] **Step 3: Run it to verify it fails**

Run: `npx vitest run src/features/rules/__tests__/preview.test.ts`
Expected: FAIL, cannot find module `../preview`.

- [ ] **Step 4: Write preview.ts**

```ts
import {
  computePeriod, datesBetween, toClock, weekForDate, weekdayOf,
  type CalculateInput, type Config, type ContractDay, type DayType, type Rule, type Shift, type Worker,
} from "@/engine";

export interface PreviewSample {
  hourlyWage: number;
  weeklyContractedHours: number;
  contractedHoursThatDay: number;
  date: string;
  start: string;
  end: string;
  breakMinutes: number;
  dayType: DayType;
}

const PREVIEW_WEEK: Config["week"] = { mode: "weekday", startWeekday: 1, startDayOfMonth: 1, remainder: "separate", monthAttribution: "weekEnd", hourLimitWarning: null };

function dayOf(hours: number): ContractDay {
  return { start: "00:00", end: toClock(Math.round(hours * 60) % 1440), breakMinutes: 0 };
}

/** Sample worker: the sample day's contracted hours on its weekday, the rest of the weekly hours on one other weekday. */
export function buildPreviewInput(rule: Rule, s: PreviewSample, minimumWage: number): CalculateInput {
  const wd = weekdayOf(s.date);
  const other = (wd + 3) % 7;
  const contract: Record<number, ContractDay | null> = {};
  if (s.contractedHoursThatDay > 0) contract[wd] = dayOf(s.contractedHoursThatDay);
  const remaining = s.weeklyContractedHours - s.contractedHoursThatDay;
  if (remaining > 0) contract[other] = dayOf(Math.min(remaining, 23.98));

  const worker: Worker = {
    id: "preview", name: "예시 직원", hourlyWage: s.hourlyWage, startDate: null, endDate: null,
    restWeekday: s.dayType === "restday" ? wd : (wd + 6) % 7, contract, active: true,
  };

  const overrides: Record<string, DayType> = {};
  if (s.dayType !== "weekday" && s.dayType !== "weekend" && s.dayType !== "restday") overrides[s.date] = s.dayType;

  const config: Config = {
    id: "preview", name: "미리보기", builtin: false, schemaVersion: 1, minimumWage,
    week: PREVIEW_WEEK,
    calendar: { weekendWeekdays: s.dayType === "weekend" ? [wd] : [], overrides, customTypes: [] },
    rules: [rule],
  };

  const breaks = s.breakMinutes > 0 ? [midBreak(s.start, s.end, s.breakMinutes)] : [];
  const shifts: Shift[] = [{ id: "sample", workerId: "preview", date: s.date, start: s.start, end: s.end, breaks, kind: "work" }];

  const [year, month] = [Number(s.date.slice(0, 4)), Number(s.date.slice(5, 7))];
  const period = computePeriod(PREVIEW_WEEK, year, month);
  const week = weekForDate(period, s.date);
  if (week) {
    for (const d of datesBetween(week.start, week.end)) {
      if (d !== s.date && contract[weekdayOf(d)]) {
        shifts.push({ id: `leave-${d}`, workerId: "preview", date: d, start: "00:00", end: "00:01", breaks: [], kind: "leave" });
      }
    }
  }
  return { config, workers: [worker], shifts, year, month };
}

export function midBreak(start: string, end: string, minutes: number): { start: string; end: string } {
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  let s = sh * 60 + sm;
  let e = eh * 60 + em;
  if (e <= s) e += 1440;
  const mid = Math.floor((s + e) / 2 - minutes / 2);
  return { start: toClock(mid), end: toClock(mid + minutes) };
}
```

Note: `toClock` in `src/engine/time.ts` accepts `24:00` input only via `end: "24:00"`; `toMinutes("24:00")` is 1440 and is handled by `paidIntervals` as "end past start", so a sample `end` of `"24:00"` is valid.

- [ ] **Step 5: Run the test, typecheck, commit**

Run: `npx vitest run src/features/rules && npm run typecheck`
Expected: PASS (3 tests), clean.

```bash
git add advanced_wage_calculator/src/features/rules
git commit -m "feat(advanced): rule defaults and preview input builder

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 3: Rule builder forms

**Files:**
- Create: `advanced_wage_calculator/src/features/rules/ConditionEditor.tsx`
- Create: `advanced_wage_calculator/src/features/rules/EffectEditor.tsx`
- Create: `advanced_wage_calculator/src/features/rules/WeeklyRestForm.tsx`
- Create: `advanced_wage_calculator/src/features/rules/PaidHolidayForm.tsx`
- Create: `advanced_wage_calculator/src/features/rules/RateBaseToggle.tsx`

- [ ] **Step 1: Write RateBaseToggle.tsx**

```tsx
import { useId } from "react";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { RateBase } from "@/engine";

interface Props {
  value: RateBase;
  minimumWage: number;
  onChange: (next: RateBase) => void;
}

export default function RateBaseToggle({ value, minimumWage, onChange }: Props) {
  const id = useId();
  return (
    <div className="flex items-center gap-2">
      <Switch id={id} checked={value === "minimumWage"} onCheckedChange={(c) => onChange(c ? "minimumWage" : "workerWage")} />
      <Label htmlFor={id} className="text-sm">
        계산 시 R을 설정된 최저시급({minimumWage.toLocaleString()}원)으로 사용
      </Label>
    </div>
  );
}
```

- [ ] **Step 2: Write ConditionEditor.tsx**

```tsx
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FIXED_DAY_TYPES, type Condition, type CustomDayType, type DayType } from "@/engine";
import { dayTypeLabel } from "@/lib/describeRule";
import { WEEKDAY_LABELS } from "@/lib/format";
import { CONDITION_KINDS, defaultCondition } from "./defaults";

interface Props {
  conditions: Condition[];
  customTypes: CustomDayType[];
  onChange: (next: Condition[]) => void;
}

function toggle<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

export default function ConditionEditor({ conditions, customTypes, onChange }: Props) {
  const update = (i: number, c: Condition) => onChange(conditions.map((x, j) => (j === i ? c : x)));
  const remove = (i: number) => onChange(conditions.filter((_, j) => j !== i));
  const allTypes: DayType[] = [...FIXED_DAY_TYPES, ...customTypes.map((c) => c.id)];

  return (
    <div className="flex flex-col gap-2">
      {conditions.map((c, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2 border rounded-md p-2 bg-white">
          <Select value={c.kind} onValueChange={(k) => update(i, defaultCondition(k as Condition["kind"]))}>
            <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
            <SelectContent>{CONDITION_KINDS.map((k) => <SelectItem key={k.kind} value={k.kind}>{k.label}</SelectItem>)}</SelectContent>
          </Select>

          {c.kind === "timeOfDay" && (
            <>
              <Input type="time" step={900} className="w-28" value={c.from} onChange={(e) => update(i, { ...c, from: e.target.value })} />
              <span>~</span>
              <Input type="time" step={900} className="w-28" value={c.to} onChange={(e) => update(i, { ...c, to: e.target.value })} />
              <span className="text-xs text-muted-foreground">자정을 넘겨도 됩니다</span>
            </>
          )}
          {c.kind === "dayType" && allTypes.map((t) => (
            <label key={t} className="flex items-center gap-1 text-sm">
              <Checkbox checked={c.in.includes(t)} onCheckedChange={() => update(i, { ...c, in: toggle(c.in, t) })} />
              {dayTypeLabel(t, customTypes)}
            </label>
          ))}
          {c.kind === "weekday" && WEEKDAY_LABELS.map((l, wd) => (
            <label key={wd} className="flex items-center gap-1 text-sm">
              <Checkbox checked={c.in.includes(wd)} onCheckedChange={() => update(i, { ...c, in: toggle(c.in, wd) })} />
              {l}
            </label>
          ))}
          {(c.kind === "beyondHoursDaily" || c.kind === "withinHoursDaily" || c.kind === "beyondHoursWeekly") && (
            <>
              <Input type="number" min={0.25} step={0.25} className="w-24" value={c.hours} onChange={(e) => update(i, { ...c, hours: Number(e.target.value) })} />
              <span className="text-sm">시간</span>
            </>
          )}
          {c.kind === "weeklyContractedHours" && (
            <>
              <Input type="number" min={0} step={0.5} className="w-24" value={c.hours} onChange={(e) => update(i, { ...c, hours: Number(e.target.value) })} />
              <Select value={c.op} onValueChange={(op) => update(i, { ...c, op: op as ">=" | "<" })}>
                <SelectTrigger className="w-24"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value=">=">이상</SelectItem><SelectItem value="<">미만</SelectItem></SelectContent>
              </Select>
            </>
          )}
          {(c.kind === "beyondContractDaily" || c.kind === "beyondContractWeekly") && (
            <span className="text-xs text-muted-foreground">직원의 계약 근무시간을 넘긴 부분에 적용</span>
          )}
          <Button size="icon" variant="ghost" className="ml-auto text-destructive" onClick={() => remove(i)} aria-label="조건 삭제"><Trash2 className="h-4 w-4" /></Button>
        </div>
      ))}
      <div>
        <Button variant="outline" size="sm" onClick={() => onChange([...conditions, defaultCondition("timeOfDay")])}>조건 추가</Button>
        <span className="text-xs text-muted-foreground ml-2">조건이 없으면 모든 근무시간에 적용됩니다. 여러 조건은 모두 만족해야 합니다.</span>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Write EffectEditor.tsx**

```tsx
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { Effect } from "@/engine";
import RateBaseToggle from "./RateBaseToggle";

interface Props {
  value: Effect;
  minimumWage: number;
  onChange: (next: Effect) => void;
}

export default function EffectEditor({ value, minimumWage, onChange }: Props) {
  return (
    <div className="flex flex-col gap-3">
      <RadioGroup value={value.mode} onValueChange={(mode) => onChange({ ...value, mode: mode as Effect["mode"] })} className="flex flex-col gap-2">
        <label className="flex items-start gap-2 text-sm">
          <RadioGroupItem value="multiplier" className="mt-1" />
          <span><b>배율</b>: 그 시간의 시급을 R × 값으로 바꿉니다. 배율 규칙이 여러 개 겹치면 시간당 금액이 가장 큰 하나만 적용됩니다.</span>
        </label>
        <label className="flex items-start gap-2 text-sm">
          <RadioGroupItem value="addon" className="mt-1" />
          <span><b>가산</b>: R × 값을 그 시간에 더합니다. 다른 규칙과 항상 중복해서 적용됩니다.</span>
        </label>
      </RadioGroup>
      <div className="flex items-center gap-2">
        <Label>값</Label>
        <Input type="number" min={0} step={0.1} className="w-24" value={value.value} onChange={(e) => onChange({ ...value, value: Number(e.target.value) })} />
        <span className="text-sm text-muted-foreground">{value.mode === "multiplier" ? "예: 1.5 = 150%" : "예: 0.5 = +50%"}</span>
      </div>
      <RateBaseToggle value={value.rateBase} minimumWage={minimumWage} onChange={(rateBase) => onChange({ ...value, rateBase })} />
    </div>
  );
}
```

- [ ] **Step 4: Write WeeklyRestForm.tsx**

```tsx
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { WeeklyRestRule } from "@/engine";
import RateBaseToggle from "./RateBaseToggle";

interface Props {
  value: WeeklyRestRule;
  minimumWage: number;
  onChange: (next: WeeklyRestRule) => void;
}

export default function WeeklyRestForm({ value, minimumWage, onChange }: Props) {
  const set = (p: Partial<WeeklyRestRule>) => onChange({ ...value, ...p });
  const capText = value.capHours == null ? "주 시간" : `min(주 시간, ${value.capHours})`;
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <Label>주 시간 기준</Label>
          <Select value={value.basis} onValueChange={(b) => set({ basis: b as WeeklyRestRule["basis"] })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="contracted">계약 근무시간 (법정)</SelectItem>
              <SelectItem value="actual">실제 근무시간 (기존 계산기)</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1">
          <Label>최소 주 시간</Label>
          <Input type="number" min={0} step={0.5} value={value.minWeeklyHours} onChange={(e) => set({ minWeeklyHours: Number(e.target.value) })} />
        </div>
        <div className="flex flex-col gap-1">
          <Label>상한 시간 (비우면 없음)</Label>
          <Input type="number" min={1} value={value.capHours ?? ""} onChange={(e) => set({ capHours: e.target.value === "" ? null : Number(e.target.value) })} />
        </div>
        <div className="flex flex-col gap-1">
          <Label>나누는 값</Label>
          <Input type="number" min={0.1} step={0.5} value={value.divisor} onChange={(e) => set({ divisor: Number(e.target.value) })} />
        </div>
        <div className="flex flex-col gap-1">
          <Label>곱하는 시간</Label>
          <Input type="number" min={0.1} step={0.5} value={value.unitHours} onChange={(e) => set({ unitHours: Number(e.target.value) })} />
        </div>
        <div className="flex flex-col gap-1">
          <Label>배율</Label>
          <Input type="number" min={0} step={0.1} value={value.multiplier} onChange={(e) => set({ multiplier: Number(e.target.value) })} />
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox checked={value.requireAttendance} onCheckedChange={(c) => set({ requireAttendance: c === true })} />
        개근해야 지급 (계약 근무일에 빠지면 그 주는 없음)
      </label>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox checked={value.requireEmployedThroughRestDay} onCheckedChange={(c) => set({ requireEmployedThroughRestDay: c === true })} />
        그 주 마지막 날까지 재직해야 지급
      </label>
      <RateBaseToggle value={value.rateBase} minimumWage={minimumWage} onChange={(rateBase) => set({ rateBase })} />
      <p className="text-sm bg-green-50 border border-green-200 rounded p-2">
        주휴시간 = {capText} ÷ {value.divisor} × {value.unitHours} · 지급액 = 주휴시간 × R × {value.multiplier}
      </p>
    </div>
  );
}
```

- [ ] **Step 5: Write PaidHolidayForm.tsx**

```tsx
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FIXED_DAY_TYPES, type CustomDayType, type DayType, type PaidHolidayRule } from "@/engine";
import { dayTypeLabel } from "@/lib/describeRule";
import RateBaseToggle from "./RateBaseToggle";

interface Props {
  value: PaidHolidayRule;
  customTypes: CustomDayType[];
  minimumWage: number;
  onChange: (next: PaidHolidayRule) => void;
}

export default function PaidHolidayForm({ value, customTypes, minimumWage, onChange }: Props) {
  const set = (p: Partial<PaidHolidayRule>) => onChange({ ...value, ...p });
  const allTypes: DayType[] = [...FIXED_DAY_TYPES, ...customTypes.map((c) => c.id)];
  const toggleType = (t: DayType) => set({ dayTypes: value.dayTypes.includes(t) ? value.dayTypes.filter((x) => x !== t) : [...value.dayTypes, t] });
  return (
    <div className="flex flex-col gap-3">
      <div>
        <Label>유급으로 보장할 날짜 유형</Label>
        <div className="flex flex-wrap gap-3 mt-1">
          {allTypes.map((t) => (
            <label key={t} className="flex items-center gap-1 text-sm">
              <Checkbox checked={value.dayTypes.includes(t)} onCheckedChange={() => toggleType(t)} />
              {dayTypeLabel(t, customTypes)}
            </label>
          ))}
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox checked={value.requireScheduledDay} onCheckedChange={(c) => set({ requireScheduledDay: c === true })} />
        그 날이 직원의 계약 근무일일 때만 지급
      </label>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <Label>최소 주 소정근로시간 (비우면 없음)</Label>
          <Input type="number" min={0} value={value.minWeeklyContractedHours ?? ""} onChange={(e) => set({ minWeeklyContractedHours: e.target.value === "" ? null : Number(e.target.value) })} />
        </div>
        <div className="flex flex-col gap-1">
          <Label>지급 시간</Label>
          <Select value={value.hoursBasis} onValueChange={(h) => set({ hoursBasis: h as PaidHolidayRule["hoursBasis"] })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="contractedThatDay">그날 계약시간</SelectItem>
              <SelectItem value="fixed">고정 시간</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {value.hoursBasis === "fixed" && (
          <div className="flex flex-col gap-1">
            <Label>고정 시간</Label>
            <Input type="number" min={0} step={0.5} value={value.fixedHours ?? ""} onChange={(e) => set({ fixedHours: e.target.value === "" ? null : Number(e.target.value) })} />
          </div>
        )}
        <div className="flex flex-col gap-1">
          <Label>배율</Label>
          <Input type="number" min={0} step={0.1} value={value.multiplier} onChange={(e) => set({ multiplier: Number(e.target.value) })} />
        </div>
      </div>
      <RateBaseToggle value={value.rateBase} minimumWage={minimumWage} onChange={(rateBase) => set({ rateBase })} />
      <p className="text-xs text-muted-foreground">쉬어도 지급되는 금액입니다. 그날 일하면 근무시간은 휴일 규칙으로 따로 계산되어 더해집니다. 같은 날 여러 유급휴일 규칙이 맞으면 가장 큰 금액 하나만 지급됩니다.</p>
    </div>
  );
}
```

- [ ] **Step 6: Typecheck and commit**

Run: `npm run typecheck`
Expected: clean.

```bash
git add advanced_wage_calculator/src/features/rules
git commit -m "feat(advanced): rule builder forms

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 4: Rule preview and the rule builder page

**Files:**
- Create: `advanced_wage_calculator/src/features/rules/RulePreview.tsx`
- Create: `advanced_wage_calculator/src/features/rules/RuleBuilderPage.tsx`
- Modify: `advanced_wage_calculator/src/App.tsx` (replace the three `RuleBuilderPlaceholder` routes)

- [ ] **Step 1: Write RulePreview.tsx**

```tsx
import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FIXED_DAY_TYPES, calculateMonth, type CustomDayType, type DayType, type Rule } from "@/engine";
import { CATEGORY_LABELS, dayTypeLabel } from "@/lib/describeRule";
import { hours, won } from "@/lib/format";
import { buildPreviewInput, type PreviewSample } from "./preview";

interface Props {
  rule: Rule;
  customTypes: CustomDayType[];
  minimumWage: number;
}

export default function RulePreview({ rule, customTypes, minimumWage }: Props) {
  const [s, setS] = useState<PreviewSample>({
    hourlyWage: minimumWage || 10320, weeklyContractedHours: 20, contractedHoursThatDay: 5,
    date: "2026-10-05", start: "18:00", end: "24:00", breakMinutes: 0, dayType: "weekday",
  });
  const set = (p: Partial<PreviewSample>) => setS({ ...s, ...p });

  const result = useMemo(() => {
    try {
      return calculateMonth(buildPreviewInput(rule, s, minimumWage)).workers[0];
    } catch {
      return null;
    }
  }, [rule, s, minimumWage]);

  const allTypes: DayType[] = [...FIXED_DAY_TYPES, ...customTypes.map((c) => c.id)];
  const ruleLines = result?.lines.filter((l) => l.ruleId === rule.id) ?? [];

  return (
    <div className="flex flex-col gap-3 bg-white rounded-md border p-3 text-sm">
      <h4 className="font-semibold">미리보기</h4>
      <div className="grid grid-cols-2 gap-2">
        <div><Label className="text-xs">직원 시급</Label><Input type="number" value={s.hourlyWage} onChange={(e) => set({ hourlyWage: Number(e.target.value) })} /></div>
        <div><Label className="text-xs">주 소정근로시간</Label><Input type="number" step={0.5} value={s.weeklyContractedHours} onChange={(e) => set({ weeklyContractedHours: Number(e.target.value) })} /></div>
        <div><Label className="text-xs">그날 계약시간</Label><Input type="number" step={0.5} value={s.contractedHoursThatDay} onChange={(e) => set({ contractedHoursThatDay: Number(e.target.value) })} /></div>
        <div><Label className="text-xs">날짜</Label><Input type="date" value={s.date} onChange={(e) => set({ date: e.target.value })} /></div>
        <div><Label className="text-xs">출근</Label><Input type="time" step={900} value={s.start} onChange={(e) => set({ start: e.target.value })} /></div>
        <div><Label className="text-xs">퇴근</Label><Input type="time" step={900} value={s.end} onChange={(e) => set({ end: e.target.value })} /></div>
        <div><Label className="text-xs">휴게(분)</Label><Input type="number" step={5} value={s.breakMinutes} onChange={(e) => set({ breakMinutes: Number(e.target.value) })} /></div>
        <div>
          <Label className="text-xs">날짜 유형</Label>
          <Select value={s.dayType} onValueChange={(t) => set({ dayType: t })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{allTypes.map((t) => <SelectItem key={t} value={t}>{dayTypeLabel(t, customTypes)}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>

      <div className="border-t pt-2">
        {!result && <p className="text-destructive">미리보기를 계산할 수 없습니다. 입력값을 확인하세요.</p>}
        {result && ruleLines.length === 0 && <p className="text-muted-foreground">이 규칙은 예시 근무에 적용되지 않습니다.</p>}
        {result && ruleLines.length > 0 && (
          <table className="w-full">
            <thead><tr className="text-left text-xs text-muted-foreground"><th>항목</th><th>시간</th><th>시간당</th><th className="text-right">금액</th></tr></thead>
            <tbody>
              {ruleLines.map((l, i) => (
                <tr key={i}>
                  <td>{CATEGORY_LABELS[l.category]} · {l.ruleName}{l.weekId ? ` (주 ${l.weekId})` : ""}</td>
                  <td>{hours(l.hours)}</td>
                  <td>{won(l.ratePerHour)}</td>
                  <td className="text-right">{won(l.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {result && <p className="text-xs text-muted-foreground mt-2">예시 근무 전체 지급액(기본 시급 포함): {won(result.gross)}</p>}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Write RuleBuilderPage.tsx**

```tsx
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useActiveConfig, useConfigById, useRules, useSaveConfig, useSaveRule } from "@/data/hooks";
import { cloneConfig, type Config, type DayCalendar, type Rule, type RuleCategory } from "@/engine";
import { CATEGORY_LABELS } from "@/lib/describeRule";
import { newId } from "@/lib/ids";
import DayTypeCalendar from "@/features/calendar/DayTypeCalendar";
import ConditionEditor from "./ConditionEditor";
import EffectEditor from "./EffectEditor";
import PaidHolidayForm from "./PaidHolidayForm";
import RulePreview from "./RulePreview";
import WeeklyRestForm from "./WeeklyRestForm";
import { defaultRule, ruleWithCategory } from "./defaults";

const CATEGORIES: RuleCategory[] = ["BASE", "OVERTIME", "NIGHT", "HOLIDAY", "WEEKLY_REST", "PAID_HOLIDAY"];

function needsCalendar(rule: Rule): boolean {
  if (rule.category === "PAID_HOLIDAY") return true;
  if (rule.category === "WEEKLY_REST") return false;
  return rule.conditions.some((c) => c.kind === "dayType");
}

export default function RuleBuilderPage() {
  const { configId, index, ruleId } = useParams();
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const targetId = configId ?? search.get("config") ?? undefined;
  const active = useActiveConfig();
  const byId = useConfigById(targetId);
  const target: Config | undefined = targetId ? byId.config : active.config;
  const { data: library = [] } = useRules();
  const saveRule = useSaveRule();
  const saveConfig = useSaveConfig();

  const [draft, setDraft] = useState<Rule | null>(null);
  const [calendar, setCalendar] = useState<DayCalendar | null>(null);
  const [calendarDirty, setCalendarDirty] = useState(false);

  const editingInConfig = configId !== undefined && index !== undefined;
  const loading = byId.isLoading || active.isLoading;

  useEffect(() => {
    if (loading || draft) return;
    if (editingInConfig && target) {
      const r = target.rules[Number(index)];
      setDraft(r ? cloneConfig({ ...target, rules: [r] }).rules[0] : null);
    } else if (ruleId) {
      const r = library.find((x) => x.id === ruleId);
      if (r) setDraft(JSON.parse(JSON.stringify(r)));
    } else {
      setDraft(defaultRule("NIGHT"));
    }
  }, [loading, draft, editingInConfig, target, index, ruleId, library]);

  useEffect(() => {
    if (target && !calendar) setCalendar(cloneConfig(target).calendar);
  }, [target, calendar]);

  const minimumWage = target?.minimumWage ?? 10320;
  const customTypes = calendar?.customTypes ?? [];
  const readOnly = draft?.builtin === true;

  const problem = useMemo(() => {
    if (!draft) return null;
    if (!draft.name.trim()) return "규칙 이름을 입력하세요.";
    if (draft.category === "PAID_HOLIDAY" && draft.dayTypes.length === 0) return "날짜 유형을 하나 이상 고르세요.";
    if (draft.category === "PAID_HOLIDAY" && draft.hoursBasis === "fixed" && !((draft.fixedHours ?? 0) > 0)) return "고정 시간을 입력하세요.";
    if (draft.category === "WEEKLY_REST" && !(draft.divisor > 0 && draft.unitHours > 0)) return "나누는 값과 곱하는 시간은 0보다 커야 합니다.";
    if (draft.category !== "WEEKLY_REST" && draft.category !== "PAID_HOLIDAY") {
      for (const c of draft.conditions) {
        if ((c.kind === "dayType" || c.kind === "weekday") && c.in.length === 0) return "조건의 선택 항목이 비어 있습니다.";
        if (c.kind === "timeOfDay" && c.from === c.to) return "시간대의 시작과 끝이 같습니다.";
      }
    }
    return null;
  }, [draft]);

  if (loading || !draft || !calendar) return null;
  if (!target && (editingInConfig || search.get("config"))) return <p className="text-muted-foreground">설정을 찾을 수 없습니다.</p>;

  const onCalendarChange = (next: DayCalendar) => { setCalendar(next); setCalendarDirty(true); };

  const persistCalendarIfDirty = async () => {
    if (!calendarDirty || !target) return;
    if (target.builtin) { toast.warning("기본 제공 설정의 달력은 바꿀 수 없어 달력 변경은 저장하지 않았습니다."); return; }
    const confirmed = editingInConfig || window.confirm(`달력 변경을 "${target.name}" 설정에 저장할까요?`);
    if (!confirmed) return;
    await saveConfig.mutateAsync({ ...target, calendar });
    setCalendarDirty(false);
  };

  const guard = () => { if (problem) toast.error(problem); return !problem; };

  const saveToLibrary = async () => {
    if (!guard()) return;
    const rule: Rule = { ...draft, builtin: false, id: ruleId ? draft.id : newId() };
    await saveRule.mutateAsync(rule);
    await persistCalendarIfDirty();
    toast.success("내 규칙에 저장했습니다.");
    navigate(`/app/rules/${rule.id}`, { replace: true });
  };

  const saveIntoConfig = async () => {
    if (!guard() || !target) return;
    if (target.builtin) { toast.error("기본 제공 설정에는 추가할 수 없습니다. 설정을 복제한 뒤 추가하세요."); return; }
    const rules = [...target.rules];
    const rule: Rule = { ...draft, builtin: false, id: editingInConfig ? draft.id : newId() };
    if (editingInConfig) rules[Number(index)] = rule; else rules.push(rule);
    await saveConfig.mutateAsync({ ...target, calendar, rules });
    setCalendarDirty(false);
    toast.success(`"${target.name}" 설정에 저장했습니다.`);
    navigate(`/app/settings/${target.id}`);
  };

  const saveBoth = async () => {
    if (!guard() || !target) return;
    await saveRule.mutateAsync({ ...draft, builtin: false, id: newId() });
    await saveIntoConfig();
  };

  return (
    <div className="flex flex-col gap-4 max-w-6xl">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">{editingInConfig ? `규칙 편집 · ${target?.name}` : ruleId ? "내 규칙 편집" : "규칙 만들기"}</h2>
        {target && <span className="text-sm text-muted-foreground">대상 설정: {target.name}</span>}
      </div>

      <Tabs value={draft.category} onValueChange={(c) => !readOnly && setDraft(ruleWithCategory(draft, c as RuleCategory))}>
        <TabsList>{CATEGORIES.map((c) => <TabsTrigger key={c} value={c}>{CATEGORY_LABELS[c]}</TabsTrigger>)}</TabsList>
      </Tabs>

      <div className="grid grid-cols-[1fr_minmax(20rem,26rem)] gap-4 items-start">
        <div className="flex flex-col gap-4">
          <Card className="p-4 flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <Label>이름</Label>
              <Input value={draft.name} disabled={readOnly} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </div>
            <div className="flex flex-col gap-1">
              <Label>설명 (선택)</Label>
              <Textarea value={draft.description ?? ""} disabled={readOnly} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
            </div>
          </Card>

          <Card className="p-4 flex flex-col gap-3">
            {draft.category === "WEEKLY_REST" ? (
              <WeeklyRestForm value={draft} minimumWage={minimumWage} onChange={setDraft} />
            ) : draft.category === "PAID_HOLIDAY" ? (
              <PaidHolidayForm value={draft} customTypes={customTypes} minimumWage={minimumWage} onChange={setDraft} />
            ) : (
              <>
                <h3 className="font-semibold">조건</h3>
                <ConditionEditor conditions={draft.conditions} customTypes={customTypes} onChange={(conditions) => setDraft({ ...draft, conditions })} />
                <h3 className="font-semibold mt-2">계산</h3>
                <EffectEditor value={draft.effect} minimumWage={minimumWage} onChange={(effect) => setDraft({ ...draft, effect })} />
              </>
            )}
          </Card>

          {needsCalendar(draft) && (
            <Card className="p-4 flex flex-col gap-2">
              <h3 className="font-semibold">달력 · 날짜 유형 지정</h3>
              <p className="text-xs text-muted-foreground">날짜를 눌러 유형을 지정합니다. 변경은 대상 설정의 달력에 저장됩니다.</p>
              <DayTypeCalendar calendar={calendar} onChange={onCalendarChange} />
            </Card>
          )}
        </div>

        <RulePreview rule={draft} customTypes={customTypes} minimumWage={minimumWage} />
      </div>

      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={() => navigate(-1)}>취소</Button>
        {!readOnly && <Button variant="outline" onClick={saveToLibrary}>내 규칙에 저장</Button>}
        {!readOnly && target && !target.builtin && <Button variant="outline" onClick={saveIntoConfig}>{editingInConfig ? "설정에 저장" : "설정에 추가"}</Button>}
        {!readOnly && target && !target.builtin && !editingInConfig && <Button onClick={saveBoth}>둘 다</Button>}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Wire the routes in App.tsx**

Replace the import of `RuleBuilderPlaceholder` with `import RuleBuilderPage from "@/features/rules/RuleBuilderPage";` and the three routes with:

```tsx
<Route path="settings/:configId/rules/:index" element={<RuleBuilderPage />} />
<Route path="rules/new" element={<RuleBuilderPage />} />
<Route path="rules/:ruleId" element={<RuleBuilderPage />} />
```

Remove `RuleBuilderPlaceholder` from `src/features/placeholders.tsx`.

- [ ] **Step 4: Verify in the browser**

Run: `npm run dev`. With a duplicated (editable) config active, open 규칙 만들기. The NIGHT default shows; the preview lists a 2-hour night line. Switch to HOLIDAY: the calendar appears; click "2026년 공휴일 불러오기"; set the preview date to 2026-10-09 and day type 공휴일 and confirm a 1.5× line. Switch to WEEKLY_REST and change the divisor: the formula text updates. Name the rule and click 둘 다: the config editor opens with the new rule at the bottom, and 내 규칙 in the picker lists it. Open a built-in rule by duplicating the official config and clicking 편집 on a rule: it is editable (copies are not built-in). Stop the server.

- [ ] **Step 5: Typecheck and commit**

Run: `npm run typecheck && npx vitest run`
Expected: clean, all pass.

```bash
git add advanced_wage_calculator/src
git commit -m "feat(advanced): rule builder page with preview and calendar

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 5: Shift utilities

**Files:**
- Create: `advanced_wage_calculator/src/features/schedule/shiftUtils.ts`
- Test: `advanced_wage_calculator/src/features/schedule/__tests__/shiftUtils.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { fillFromContract, shiftFromContract, shiftsOverlap } from "../shiftUtils";
import { computePeriod, type Shift, type Worker } from "@/engine";

const worker: Worker = {
  id: "w", name: "A", hourlyWage: 10320, startDate: "2026-10-07", endDate: null, restWeekday: 0,
  contract: { 1: { start: "10:00", end: "16:00", breakMinutes: 30 }, 3: { start: "18:00", end: "02:00", breakMinutes: 60 } },
  active: true,
};
const period = computePeriod({ mode: "weekday", startWeekday: 1, startDayOfMonth: 1, remainder: "separate", monthAttribution: "weekEnd", hourLimitWarning: null }, 2026, 10);

describe("shiftFromContract", () => {
  it("places one break at the midpoint", () => {
    const s = shiftFromContract(worker, "2026-10-05")!;
    expect(s).toMatchObject({ start: "10:00", end: "16:00", breaks: [{ start: "12:45", end: "13:15" }] });
    const n = shiftFromContract(worker, "2026-10-07")!;
    expect(n.breaks).toEqual([{ start: "21:30", end: "22:30" }]);
    expect(shiftFromContract(worker, "2026-10-06")).toBeNull();
  });
});

describe("fillFromContract", () => {
  it("creates shifts for contracted days in the period without one, respecting the start date", () => {
    const existing: Shift[] = [{ id: "x", workerId: "w", date: "2026-10-12", start: "10:00", end: "16:00", breaks: [], kind: "work" }];
    const created = fillFromContract([worker], existing, period);
    expect(created.map((s) => s.date)).toEqual(["2026-10-07", "2026-10-14", "2026-10-19", "2026-10-21"]);
  });
});

describe("shiftsOverlap", () => {
  const a: Shift = { id: "a", workerId: "w", date: "2026-10-05", start: "10:00", end: "16:00", breaks: [], kind: "work" };
  it("detects overlap on the same day and across midnight", () => {
    expect(shiftsOverlap(a, { ...a, id: "b", start: "15:00", end: "18:00" })).toBe(true);
    expect(shiftsOverlap(a, { ...a, id: "b", start: "16:00", end: "18:00" })).toBe(false);
    const night: Shift = { ...a, id: "n", date: "2026-10-04", start: "20:00", end: "11:00" };
    expect(shiftsOverlap(night, a)).toBe(true);
    expect(shiftsOverlap({ ...night, end: "09:00" }, a)).toBe(false);
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/features/schedule/__tests__/shiftUtils.test.ts`
Expected: FAIL, cannot find module `../shiftUtils`.

- [ ] **Step 3: Write shiftUtils.ts**

```ts
import { addDays, differenceInCalendarDays, parseISO } from "date-fns";
import { datesBetween, isEmployedOn, toClock, toMinutes, weekdayOf, type PayPeriod, type Shift, type Worker } from "@/engine";
import { newId } from "@/lib/ids";
import { midBreak } from "@/features/rules/preview";

export function shiftFromContract(worker: Worker, date: string): Shift | null {
  const day = worker.contract[weekdayOf(date)];
  if (!day) return null;
  return {
    id: newId(), workerId: worker.id, date, start: day.start, end: day.end,
    breaks: day.breakMinutes > 0 ? [midBreak(day.start, day.end, day.breakMinutes)] : [],
    kind: "work",
  };
}

export function fillFromContract(workers: Worker[], existing: Shift[], period: PayPeriod): Shift[] {
  const have = new Set(existing.map((s) => `${s.workerId}|${s.date}`));
  const out: Shift[] = [];
  for (const w of workers) {
    if (!w.active) continue;
    for (const date of datesBetween(period.start, period.end)) {
      if (!isEmployedOn(w, date) || have.has(`${w.id}|${date}`)) continue;
      const s = shiftFromContract(w, date);
      if (s) out.push(s);
    }
  }
  return out;
}

function absoluteSpan(s: Shift): [number, number] {
  const dayOffset = differenceInCalendarDays(parseISO(s.date), parseISO("2000-01-01")) * 1440;
  const start = dayOffset + toMinutes(s.start);
  let end = dayOffset + toMinutes(s.end);
  if (end <= start) end += 1440;
  return [start, end];
}

export function shiftsOverlap(a: Shift, b: Shift): boolean {
  if (a.workerId !== b.workerId || a.id === b.id) return false;
  const [as, ae] = absoluteSpan(a);
  const [bs, be] = absoluteSpan(b);
  return as < be && bs < ae;
}

export function nextDate(date: string): string {
  const d = addDays(parseISO(date), 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export { toClock };
```

- [ ] **Step 4: Run the test, commit**

Run: `npx vitest run src/features/schedule`
Expected: PASS (4 tests).

```bash
git add advanced_wage_calculator/src/features/schedule
git commit -m "feat(advanced): shift utilities

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 6: Schedule page

**Files:**
- Create: `advanced_wage_calculator/src/features/schedule/ShiftDialog.tsx`
- Create: `advanced_wage_calculator/src/features/schedule/MonthGrid.tsx`
- Create: `advanced_wage_calculator/src/features/schedule/WeekSummary.tsx`
- Create: `advanced_wage_calculator/src/features/schedule/SchedulePage.tsx`
- Modify: `advanced_wage_calculator/src/App.tsx`

- [ ] **Step 1: Write ShiftDialog.tsx**

```tsx
import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toMinutes, type Shift, type Worker } from "@/engine";
import { newId } from "@/lib/ids";
import { midBreak } from "@/features/rules/preview";
import { shiftFromContract, shiftsOverlap } from "./shiftUtils";

interface Props {
  open: boolean;
  date: string;
  initial: Shift | null;
  workers: Worker[];
  others: Shift[];
  onClose: () => void;
  onSave: (shift: Shift) => void;
  onDelete: (shift: Shift) => void;
}

export default function ShiftDialog({ open, date, initial, workers, others, onClose, onSave, onDelete }: Props) {
  const [workerId, setWorkerId] = useState("");
  const [start, setStart] = useState("10:00");
  const [end, setEnd] = useState("16:00");
  const [breaks, setBreaks] = useState<{ start: string; end: string }[]>([]);
  const [kind, setKind] = useState<Shift["kind"]>("work");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setWorkerId(initial?.workerId ?? workers[0]?.id ?? "");
    setStart(initial?.start ?? "10:00");
    setEnd(initial?.end ?? "16:00");
    setBreaks(initial?.breaks ?? []);
    setKind(initial?.kind ?? "work");
    setNote(initial?.note ?? "");
    setError(null);
  }, [open, initial, workers]);

  const crossesMidnight = toMinutes(end) <= toMinutes(start);

  const applyContract = () => {
    const w = workers.find((x) => x.id === workerId);
    if (!w) return;
    const s = shiftFromContract(w, date);
    if (!s) { setError("이 직원은 이 요일에 계약 근무가 없습니다."); return; }
    setStart(s.start); setEnd(s.end); setBreaks(s.breaks); setError(null);
  };

  const addBreak = () => setBreaks([...breaks, midBreak(start, end, 30)]);
  const updateBreak = (i: number, p: Partial<{ start: string; end: string }>) => setBreaks(breaks.map((b, j) => (j === i ? { ...b, ...p } : b)));

  const submit = () => {
    if (!workerId) return setError("직원을 고르세요.");
    if (kind === "work" && start === end) return setError("출근과 퇴근 시각이 같습니다.");
    const shift: Shift = { id: initial?.id ?? newId(), workerId, date, start, end, breaks: kind === "work" ? breaks : [], kind, note: note || undefined };
    if (kind === "work") {
      const s = toMinutes(start);
      let e = toMinutes(end);
      if (e <= s) e += 1440;
      for (const b of breaks) {
        let bs = toMinutes(b.start);
        let be = toMinutes(b.end);
        if (bs < s - 720) bs += 1440; // same next-day rule as the engine's paidIntervals
        if (be <= bs) be += 1440;
        if (bs < s || be > e) return setError("휴게시간이 근무시간 밖에 있습니다.");
      }
      const clash = others.find((o) => shiftsOverlap(shift, o));
      if (clash) return setError(`같은 직원의 다른 근무(${clash.date} ${clash.start}~${clash.end})와 겹칩니다.`);
    }
    onSave(shift);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>{date} 근무 {initial ? "수정" : "추가"}</DialogTitle></DialogHeader>
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <Label>직원</Label>
            <Select value={workerId} onValueChange={setWorkerId}>
              <SelectTrigger><SelectValue placeholder="직원 선택" /></SelectTrigger>
              <SelectContent>{workers.map((w) => <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1">
            <Label>구분</Label>
            <Select value={kind} onValueChange={(k) => setKind(k as Shift["kind"])}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="work">근무</SelectItem>
                <SelectItem value="leave">휴가 (출근 인정, 급여 없음)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {kind === "work" && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1"><Label>출근</Label><Input type="time" step={900} value={start} onChange={(e) => setStart(e.target.value)} /></div>
                <div className="flex flex-col gap-1">
                  <Label>퇴근 {crossesMidnight && <span className="text-xs text-orange-600">(다음날)</span>}</Label>
                  <Input type="time" step={900} value={end} onChange={(e) => setEnd(e.target.value)} />
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <Label>휴게 (무급)</Label>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={addBreak}>휴게 추가</Button>
                    <Button size="sm" variant="outline" onClick={applyContract}>계약대로</Button>
                  </div>
                </div>
                {breaks.map((b, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <Input type="time" step={300} value={b.start} onChange={(e) => updateBreak(i, { start: e.target.value })} />
                    <span>~</span>
                    <Input type="time" step={300} value={b.end} onChange={(e) => updateBreak(i, { end: e.target.value })} />
                    <Button size="icon" variant="ghost" className="text-destructive" onClick={() => setBreaks(breaks.filter((_, j) => j !== i))} aria-label="휴게 삭제"><Trash2 className="h-4 w-4" /></Button>
                  </div>
                ))}
              </div>
            </>
          )}
          <div className="flex flex-col gap-1"><Label>메모</Label><Input value={note} onChange={(e) => setNote(e.target.value)} /></div>
          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>
        <DialogFooter className="justify-between">
          {initial ? <Button variant="ghost" className="text-destructive" onClick={() => onDelete(initial)}>삭제</Button> : <span />}
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>취소</Button>
            <Button onClick={submit}>저장</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
```

- [ ] **Step 2: Write MonthGrid.tsx**

```tsx
import { addDays, format, getDay, parseISO, subDays } from "date-fns";
import { resolveDayType, weekForDate, type Config, type PayPeriod, type Shift, type Worker } from "@/engine";
import { colorFor } from "@/features/calendar/dayTypeColors";
import { cn } from "@/lib/utils";

interface Props {
  config: Config;
  period: PayPeriod;
  year: number;
  month: number;
  shifts: Shift[];
  workers: Worker[];
  onCellClick: (date: string) => void;
  onShiftClick: (shift: Shift) => void;
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
const fmt = (d: Date) => format(d, "yyyy-MM-dd");

export default function MonthGrid({ config, period, year, month, shifts, workers, onCellClick, onShiftClick }: Props) {
  const columnStart = config.week.mode === "weekday" ? config.week.startWeekday : 1;
  const monthStart = new Date(year, month - 1, 1);
  const monthEnd = new Date(year, month, 0);
  let gridStart = parseISO(period.start) < monthStart ? parseISO(period.start) : monthStart;
  while (getDay(gridStart) !== columnStart) gridStart = subDays(gridStart, 1);
  let gridEnd = parseISO(period.end) > monthEnd ? parseISO(period.end) : monthEnd;
  while (getDay(addDays(gridEnd, 1)) !== columnStart) gridEnd = addDays(gridEnd, 1);

  const rows: string[][] = [];
  for (let d = gridStart; d <= gridEnd; d = addDays(d, 7)) rows.push(Array.from({ length: 7 }, (_, i) => fmt(addDays(d, i))));
  const headers = Array.from({ length: 7 }, (_, i) => WEEKDAYS[(columnStart + i) % 7]);
  const nameOf = (id: string) => workers.find((w) => w.id === id)?.name ?? "?";
  const weekIndex = new Map(period.weeks.map((w, i) => [w.id, i]));

  return (
    <div className="bg-white rounded-md border overflow-x-auto">
      <div className="grid grid-cols-7 text-center text-xs font-semibold border-b">
        {headers.map((h) => <div key={h} className="py-1">{h}</div>)}
      </div>
      {rows.map((row) => (
        <div key={row[0]} className="grid grid-cols-7 border-b last:border-b-0">
          {row.map((date) => {
            const week = weekForDate(period, date);
            const idx = week ? weekIndex.get(week.id) ?? 0 : 0;
            const inPeriod = !!week;
            const isWeekStart = week?.start === date;
            const type = resolveDayType(config.calendar, null, date);
            const dayShifts = shifts.filter((s) => s.date === date);
            return (
              <div
                key={date}
                role="button"
                tabIndex={0}
                onClick={() => onCellClick(date)}
                onKeyDown={(e) => e.key === "Enter" && onCellClick(date)}
                className={cn(
                  "min-h-[5.5rem] p-1 text-xs border-r last:border-r-0 cursor-pointer align-top",
                  inPeriod ? (idx % 2 === 0 ? "bg-green-50/60" : "bg-white") : "bg-gray-100 text-gray-400",
                  isWeekStart && "border-l-4 border-l-green-700"
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium">{Number(date.slice(8))}</span>
                  {type !== "weekday" && <span className="w-2 h-2 rounded-full" style={{ background: colorFor(type, config.calendar.customTypes) }} />}
                </div>
                {isWeekStart && week && (
                  <div className="text-[10px] text-green-800">{idx + 1}주차 {week.start.slice(5).replace("-", "/")}~{week.end.slice(5).replace("-", "/")}</div>
                )}
                <div className="flex flex-col gap-0.5 mt-1">
                  {dayShifts.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onShiftClick(s); }}
                      className={cn("text-left rounded px-1 truncate", s.kind === "leave" ? "bg-yellow-100" : "bg-green-100 hover:bg-green-200")}
                    >
                      {nameOf(s.workerId)} {s.kind === "leave" ? "휴가" : `${s.start}~${s.end}`}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 3: Write WeekSummary.tsx**

```tsx
import { paidMinutes, type Config, type PayPeriod, type Shift, type Worker } from "@/engine";
import { hours } from "@/lib/format";
import { cn } from "@/lib/utils";

interface Props {
  config: Config;
  period: PayPeriod;
  shifts: Shift[];
  workers: Worker[];
}

export default function WeekSummary({ config, period, shifts, workers }: Props) {
  const limit = config.week.hourLimitWarning;
  return (
    <div className="bg-white rounded-md border p-3 overflow-x-auto">
      <h3 className="font-semibold mb-2 text-sm">주차 요약 {limit ? `(경고 기준 ${limit}시간)` : ""}</h3>
      <table className="text-sm w-full">
        <thead>
          <tr className="text-left text-xs text-muted-foreground">
            <th className="pr-3">주차</th>
            {workers.map((w) => <th key={w.id} className="pr-3">{w.name}</th>)}
          </tr>
        </thead>
        <tbody>
          {period.weeks.map((week, i) => (
            <tr key={week.id} className="border-t">
              <td className="pr-3 py-1 whitespace-nowrap">{i + 1}주차 <span className="text-muted-foreground">{week.start.slice(5)}~{week.end.slice(5)}</span></td>
              {workers.map((w) => {
                const h = shifts
                  .filter((s) => s.workerId === w.id && s.kind === "work" && s.date >= week.start && s.date <= week.end)
                  .reduce((n, s) => n + paidMinutes(s), 0) / 60;
                const over = limit != null && h > limit;
                return <td key={w.id} className={cn("pr-3 py-1", over && "text-destructive font-semibold")}>{h > 0 ? hours(h) : "-"}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
```

- [ ] **Step 4: Write SchedulePage.tsx**

```tsx
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useActiveConfig, useDeleteShift, useSaveShift, useShifts, useWorkers } from "@/data/hooks";
import { computePeriod, type Shift } from "@/engine";
import { neighborMonths } from "@/lib/format";
import MonthGrid from "./MonthGrid";
import ShiftDialog from "./ShiftDialog";
import WeekSummary from "./WeekSummary";
import { fillFromContract } from "./shiftUtils";

export function useMonthState() {
  const now = new Date();
  const [ym, setYm] = useState({ year: now.getFullYear(), month: now.getMonth() + 1 });
  const prev = () => setYm(ym.month === 1 ? { year: ym.year - 1, month: 12 } : { ...ym, month: ym.month - 1 });
  const next = () => setYm(ym.month === 12 ? { year: ym.year + 1, month: 1 } : { ...ym, month: ym.month + 1 });
  return { ...ym, prev, next };
}

export default function SchedulePage() {
  const { year, month, prev, next } = useMonthState();
  const { config } = useActiveConfig();
  const { data: workers = [] } = useWorkers();
  const months = neighborMonths(year, month);
  const { data: shifts = [] } = useShifts(months);
  const saveShift = useSaveShift();
  const deleteShift = useDeleteShift();
  const [filter, setFilter] = useState("all");
  const [dialog, setDialog] = useState<{ open: boolean; date: string; shift: Shift | null }>({ open: false, date: "", shift: null });

  const period = useMemo(() => (config ? computePeriod(config.week, year, month) : null), [config, year, month]);
  const visibleWorkers = filter === "all" ? workers : workers.filter((w) => w.id === filter);
  const visibleShifts = filter === "all" ? shifts : shifts.filter((s) => s.workerId === filter);

  if (!config || !period) return <p className="text-muted-foreground">먼저 설정에서 사용할 설정을 고르세요.</p>;

  const onSave = (s: Shift) =>
    saveShift.mutate(s, {
      onSuccess: () => setDialog({ open: false, date: "", shift: null }),
      onError: (e) => toast.error(`저장 실패: ${(e as Error).message}`),
    });

  const onDelete = (s: Shift) => {
    if (!window.confirm("이 근무 기록을 삭제할까요?")) return;
    deleteShift.mutate(s, { onSuccess: () => setDialog({ open: false, date: "", shift: null }) });
  };

  const fill = async () => {
    const created = fillFromContract(workers, shifts, period);
    if (created.length === 0) { toast.info("추가할 근무가 없습니다."); return; }
    if (!window.confirm(`계약 근무표대로 ${created.length}건을 추가할까요?`)) return;
    for (const s of created) await saveShift.mutateAsync(s);
    toast.success(`${created.length}건을 추가했습니다.`);
  };

  return (
    <div className="flex flex-col gap-4 max-w-6xl">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <Button size="icon" variant="outline" onClick={prev} aria-label="이전 달"><ChevronLeft className="h-4 w-4" /></Button>
          <h2 className="text-xl font-semibold">{year}년 {month}월</h2>
          <Button size="icon" variant="outline" onClick={next} aria-label="다음 달"><ChevronRight className="h-4 w-4" /></Button>
          <span className="text-sm text-muted-foreground">급여 기간 {period.start} ~ {period.end} · {config.name}</span>
        </div>
        <div className="flex items-center gap-2">
          <Select value={filter} onValueChange={setFilter}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">전체 직원</SelectItem>
              {workers.map((w) => <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={fill}>계약대로 채우기</Button>
        </div>
      </div>

      <MonthGrid
        config={config} period={period} year={year} month={month} shifts={visibleShifts} workers={workers}
        onCellClick={(date) => setDialog({ open: true, date, shift: null })}
        onShiftClick={(shift) => setDialog({ open: true, date: shift.date, shift })}
      />

      <WeekSummary config={config} period={period} shifts={shifts} workers={visibleWorkers} />

      <ShiftDialog
        open={dialog.open} date={dialog.date} initial={dialog.shift} workers={workers}
        others={shifts.filter((s) => s.id !== dialog.shift?.id)}
        onClose={() => setDialog({ open: false, date: "", shift: null })}
        onSave={onSave} onDelete={onDelete}
      />
    </div>
  );
}
```

- [ ] **Step 5: Wire the route**

In `App.tsx` import `SchedulePage from "@/features/schedule/SchedulePage"` and replace the `SchedulePlaceholder` route element. Remove `SchedulePlaceholder` from `placeholders.tsx`.

- [ ] **Step 6: Verify in the browser**

Run: `npm run dev`. Open 근무표 for October 2026 with the official 5+ config active: the grid starts on Monday 28 September, cells from 26 October on are dimmed, each week's first cell carries a "N주차" label, and 3, 5 and 9 October show a red dot. Click "계약대로 채우기" with the Mon/Wed/Fri worker: 12 shifts appear. Click a shift, change the end to 01:00: "(다음날)" shows; add a break at 22:00–22:30; save. Add a second shift for the same worker overlapping it: the dialog refuses. Check the 주차 요약 shows 16.5시간 rows. Stop the server.

- [ ] **Step 7: Typecheck and commit**

Run: `npm run typecheck && npx vitest run`
Expected: clean, all pass.

```bash
git add advanced_wage_calculator/src
git commit -m "feat(advanced): schedule page with week overlays and shift dialog

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 7: Payroll page and Excel export

**Files:**
- Create: `advanced_wage_calculator/src/features/payroll/exportExcel.ts`
- Create: `advanced_wage_calculator/src/features/payroll/WorkerBreakdown.tsx`
- Create: `advanced_wage_calculator/src/features/payroll/PayrollPage.tsx`
- Modify: `advanced_wage_calculator/src/App.tsx`
- Delete: `advanced_wage_calculator/src/features/placeholders.tsx`

- [ ] **Step 1: Write exportExcel.ts**

```ts
import writeXlsxFile, { type Row } from "write-excel-file";
import type { MonthlyPayResult, RuleCategory, Worker } from "@/engine";
import { CATEGORY_LABELS } from "@/lib/describeRule";

const CATS: RuleCategory[] = ["BASE", "OVERTIME", "NIGHT", "HOLIDAY", "WEEKLY_REST", "PAID_HOLIDAY"];

export async function exportPayrollExcel(result: MonthlyPayResult, workers: Worker[], label: string) {
  const nameOf = (id: string) => workers.find((w) => w.id === id)?.name ?? "알 수 없는 직원";
  const summary: Row[] = [
    [{ value: "직원", fontWeight: "bold" }, ...CATS.map((c) => ({ value: CATEGORY_LABELS[c], fontWeight: "bold" as const })), { value: "합계", fontWeight: "bold" }],
    ...result.workers.map((w) => [
      { value: nameOf(w.workerId) },
      ...CATS.map((c) => ({ value: Math.round(w.totals[c]), type: Number })),
      { value: Math.round(w.gross), type: Number },
    ]),
    [{ value: "총계", fontWeight: "bold" }, ...CATS.map(() => ({ value: "" })), { value: Math.round(result.totalGross), type: Number }],
  ];
  const lines: Row[] = [
    ["직원", "구분", "규칙", "날짜", "주", "시간", "시간당", "금액"].map((v) => ({ value: v, fontWeight: "bold" as const })),
    ...result.workers.flatMap((w) =>
      w.lines.map((l) => [
        { value: nameOf(w.workerId) },
        { value: CATEGORY_LABELS[l.category] },
        { value: l.ruleName },
        { value: l.date ?? "" },
        { value: l.weekId ?? "" },
        { value: Math.round(l.hours * 100) / 100, type: Number },
        { value: Math.round(l.ratePerHour), type: Number },
        { value: Math.round(l.amount), type: Number },
      ])
    ),
  ];
  await writeXlsxFile([summary, lines], { sheets: ["요약", "내역"], fileName: `급여_${label}.xlsx` });
}
```

If `type Row` is not exported by the installed `write-excel-file` version, replace `Row` with `Parameters<typeof writeXlsxFile>[0][number]` or `any[]`.

- [ ] **Step 2: Write WorkerBreakdown.tsx**

```tsx
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { PayLine, RuleCategory, WorkerPayResult } from "@/engine";
import { CATEGORY_LABELS } from "@/lib/describeRule";
import { hours, won } from "@/lib/format";

const CATS: RuleCategory[] = ["BASE", "OVERTIME", "NIGHT", "HOLIDAY", "WEEKLY_REST", "PAID_HOLIDAY"];

function groupLines(lines: PayLine[]): { key: string; title: string; lines: PayLine[]; total: number }[] {
  const map = new Map<string, PayLine[]>();
  for (const l of lines) {
    const key = `${l.category}|${l.ruleId}`;
    map.set(key, [...(map.get(key) ?? []), l]);
  }
  return [...map.entries()].map(([key, ls]) => ({
    key,
    title: `${CATEGORY_LABELS[ls[0].category]} · ${ls[0].ruleName}`,
    lines: [...ls].sort((a, b) => (a.date ?? a.weekId ?? "").localeCompare(b.date ?? b.weekId ?? "")),
    total: ls.reduce((n, l) => n + l.amount, 0),
  }));
}

export default function WorkerBreakdown({ name, result }: { name: string; result: WorkerPayResult }) {
  const [open, setOpen] = useState(false);
  const groups = groupLines(result.lines);
  return (
    <Card className="p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-lg">{name}</h3>
        <span className="text-lg font-semibold">{won(result.gross)}</span>
      </div>
      {result.warnings.map((w, i) => <Badge key={i} variant="destructive" className="w-fit">{w}</Badge>)}
      <table className="text-sm w-full">
        <thead><tr className="text-left text-xs text-muted-foreground"><th>구분</th><th>시간</th><th className="text-right">금액</th></tr></thead>
        <tbody>
          {CATS.map((c) => (
            <tr key={c} className="border-t">
              <td className="py-1">{CATEGORY_LABELS[c]}</td>
              <td>{c === "BASE" || c === "OVERTIME" || c === "NIGHT" || c === "HOLIDAY" ? hours(result.hours[c]) : ""}</td>
              <td className="text-right">{won(result.totals[c])}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Button variant="ghost" size="sm" className="w-fit" onClick={() => setOpen(!open)}>{open ? "내역 닫기" : `내역 보기 (${result.lines.length}건)`}</Button>
      {open && (
        <div className="flex flex-col gap-2">
          {groups.map((g) => (
            <div key={g.key} className="border rounded p-2">
              <div className="flex justify-between text-sm font-medium"><span>{g.title}</span><span>{won(g.total)}</span></div>
              <table className="text-xs w-full mt-1">
                <tbody>
                  {g.lines.map((l, i) => (
                    <tr key={i}>
                      <td className="w-28">{l.date ?? `주 ${l.weekId}`}</td>
                      <td>{hours(l.hours)}</td>
                      <td>× {won(l.ratePerHour)}</td>
                      <td className="text-right">{won(l.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
```

- [ ] **Step 3: Write PayrollPage.tsx**

```tsx
import { useMemo } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useActiveConfig, useShifts, useWorkers } from "@/data/hooks";
import { UNKNOWN_WORKER_ID, calculateMonth } from "@/engine";
import { neighborMonths, won } from "@/lib/format";
import { useMonthState } from "@/features/schedule/SchedulePage";
import WorkerBreakdown from "./WorkerBreakdown";
import { exportPayrollExcel } from "./exportExcel";

export default function PayrollPage() {
  const { year, month, prev, next } = useMonthState();
  const { config } = useActiveConfig();
  const { data: workers = [] } = useWorkers();
  const { data: shifts = [], isLoading } = useShifts(neighborMonths(year, month));

  const result = useMemo(
    () => (config ? calculateMonth({ config, workers: workers.filter((w) => w.active), shifts, year, month }) : null),
    [config, workers, shifts, year, month]
  );

  if (!config) return <p className="text-muted-foreground">먼저 설정에서 사용할 설정을 고르세요.</p>;
  if (isLoading || !result) return null;

  const nameOf = (id: string) => (id === UNKNOWN_WORKER_ID ? "알 수 없는 직원" : workers.find((w) => w.id === id)?.name ?? id);
  const label = `${year}-${String(month).padStart(2, "0")}`;

  const onExport = () =>
    exportPayrollExcel(result, workers, label).catch((e) => toast.error(`내보내기 실패: ${(e as Error).message}`));

  return (
    <div className="flex flex-col gap-4 max-w-4xl">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <Button size="icon" variant="outline" onClick={prev} aria-label="이전 달"><ChevronLeft className="h-4 w-4" /></Button>
          <h2 className="text-xl font-semibold">{year}년 {month}월 급여</h2>
          <Button size="icon" variant="outline" onClick={next} aria-label="다음 달"><ChevronRight className="h-4 w-4" /></Button>
          <span className="text-sm text-muted-foreground">{result.period.start} ~ {result.period.end} · {config.name}</span>
        </div>
        <Button variant="outline" onClick={onExport}>엑셀 내보내기</Button>
      </div>

      {result.workers.map((w) => <WorkerBreakdown key={w.workerId} name={nameOf(w.workerId)} result={w} />)}
      {result.workers.length === 0 && <p className="text-muted-foreground">직원과 근무 기록이 없습니다.</p>}

      <div className="flex items-center justify-between bg-white rounded-md border p-4">
        <span className="font-semibold">총 지급액</span>
        <span className="text-xl font-semibold">{won(result.totalGross)}</span>
      </div>
      <p className="text-xs text-muted-foreground">금액은 원 단위로 반올림해 표시하며 계산은 반올림 없이 합니다. 4대보험·소득세 공제는 포함하지 않습니다.</p>
    </div>
  );
}
```

- [ ] **Step 4: Wire the route and delete the placeholders**

In `App.tsx` import `PayrollPage from "@/features/payroll/PayrollPage"`, replace the `PayrollPlaceholder` route element, remove the placeholders import, and delete `src/features/placeholders.tsx`.

- [ ] **Step 5: Verify in the browser against the rulebook**

Run: `npm run dev`. With the official 5+ config active (calendar loaded with 2026 holidays), the Mon/Wed/Fri worker, shifts filled from contract for October 2026 plus a Saturday 17 October 18:00–24:00 shift: the payroll for October shows 연장 6시간 92,880원, 야간 2시간 10,320원, 주휴 136,224원, 유급휴일 for 5 and 9 October (5.5 h each), and 휴일 for the worked 5 and 9 October shifts. Switch the active config to 공식 규정 (5인 미만): 연장, 야간, 휴일 and 유급휴일 drop to 0 and 주휴 stays. Click 엑셀 내보내기: a workbook with 요약 and 내역 sheets downloads. Stop the server.

- [ ] **Step 6: Final checks and commit**

Run: `npm run typecheck && npx vitest run && npm run build`
Expected: clean, all pass, `dist/` produced.

```bash
git add -A advanced_wage_calculator
git commit -m "feat(advanced): payroll page with breakdown and Excel export

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 8: README for the new app

**Files:**
- Create: `advanced_wage_calculator/README.md`

- [ ] **Step 1: Write README.md**

```markdown
# 급여 계산기 (고급) · advanced_wage_calculator

규칙을 직접 보고 고칠 수 있는 월급 계산기입니다. 근로기준법·기간제법의 공식 규정 두 가지(5인 이상 / 5인 미만)가 기본 제공되며, 기존 `wage_calculator`의 계산 방식은 `presets/legacy-calculator.config.json`으로 가져올 수 있습니다.

## 실행

```bash
npm install
cp src/data/config.example.ts src/data/config.ts   # Firebase 값 입력 (wage_calculator와 같은 프로젝트)
npm run dev
```

## 검사

```bash
npm run typecheck
npm test
```

`src/engine/__tests__/scenarios.test.ts`에 법률 리서치 문서의 다섯 가지 시나리오가 기대 금액과 함께 들어 있습니다.

## 구조

- `src/engine/` 순수 계산 로직. React·Firebase 의존 없음.
- `src/data/` Firebase 읽기·쓰기와 React Query 훅. 경로는 `/advanced/{uid}/...`.
- `src/features/` 화면: 설정, 규칙 만들기, 직원, 근무표, 급여 계산.
- `presets/` 가져올 수 있는 설정 파일과 공휴일 목록.

설계 문서: `../docs/superpowers/specs/2026-10-12-advanced-wage-calculator-design.md`
```

- [ ] **Step 2: Commit**

```bash
git add advanced_wage_calculator/README.md
git commit -m "docs(advanced): README

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

## Plan 3 self-check against the spec

- Section 5 규칙 만들기 (single screen, category tabs, conditions, effect with mode explanation and rate toggle, weekly-rest form with live formula, paid-holiday form, inline calendar with holiday loading and custom types, preview, three save buttons): Tasks 1 to 4.
- Section 5 근무표 (grid columns by mode, bands and labels, day-type dots, dimmed cells, 주차 요약 with limit warning, shift dialog with breaks, 다음날, 계약대로, 계약대로 채우기): Tasks 5 and 6.
- Section 5 급여 계산 (period label, per-worker category table, warnings, grouped lines, grand total, Excel with 요약 and 내역): Task 7.
- Section 7 error handling (shift validation, overlap, break outside shift, rule validation, built-in guards): Tasks 4 and 6.
- Section 4.7 rounding at display only: `won()` rounds, engine does not.

Date mode in `MonthGrid` draws Monday-start rows with a thick left border on each block's first cell, as the spec describes.
