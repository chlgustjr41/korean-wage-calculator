# Advanced Wage Calculator, Plan 1 of 3: Scaffold, Engine, Presets, Schema

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stand up `advanced_wage_calculator/` as a Vite + React + TypeScript app and implement the pure pay engine, the two built-in official configurations, the legacy preset file, the 2026 holiday file, and the import/export schema, all covered by Vitest.

**Architecture:** `src/engine/` is framework-free TypeScript. `calculateMonth()` turns a Config, Workers and Shifts into pay lines by computing the pay period, slicing shifts into tagged segments, resolving segment rules (highest multiplier wins, add-ons stack), then adding weekly-rest and paid-holiday lines. Presets are plain Config objects; the schema is zod and validates the export envelope.

**Tech Stack:** Vite 5, React 18, TypeScript 5, Tailwind 3, Vitest 2, date-fns 3, zod 3. Node 24, npm 10 (yarn is not installed on this machine).

Spec: `docs/superpowers/specs/2026-10-12-advanced-wage-calculator-design.md`. Work on branch `feature/advanced-wage-calculator`. All paths below are relative to the repository root `D:\web-project\korean-wage-calculator` unless stated. Run commands from `advanced_wage_calculator/`.

---

## File map for this plan

| File | Responsibility |
|---|---|
| `advanced_wage_calculator/package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `tailwind.config.js`, `postcss.config.js`, `.gitignore`, `src/main.tsx`, `src/App.tsx`, `src/style.css` | Scaffold. App renders a placeholder until Plan 2. |
| `src/engine/types.ts` | Every domain type. No logic. |
| `src/engine/time.ts` | `HH:mm` to minutes and back. |
| `src/engine/week.ts` | Pay period and weeks from a `WeekDefinition`. |
| `src/engine/dayTypes.ts` | Day type for a date and worker. |
| `src/engine/contract.ts` | Worker context: contracted minutes per weekday, employment range. |
| `src/engine/segments.ts` | Shifts to tagged segments. |
| `src/engine/resolve.ts` | Condition matching and per-segment rule resolution. |
| `src/engine/weeklyRest.ts` | Weekly rest lines. |
| `src/engine/paidHoliday.ts` | Paid holiday lines. |
| `src/engine/calculate.ts` | Orchestration and totals. |
| `src/engine/presets/official5Plus.ts`, `officialUnder5.ts`, `index.ts` | Built-in configs. |
| `presets/holidays/2026.json`, `presets/legacy-calculator.config.json` | Shipped data files. |
| `src/engine/schema.ts` | zod schemas, `parseConfigFile`, `serializeConfig`. |
| `src/engine/__tests__/*.test.ts` | Tests, one file per module plus `scenarios.test.ts`. |

---

### Task 1: Scaffold the Vite app

**Files:**
- Create: `advanced_wage_calculator/package.json`
- Create: `advanced_wage_calculator/vite.config.ts`
- Create: `advanced_wage_calculator/tsconfig.json`
- Create: `advanced_wage_calculator/index.html`
- Create: `advanced_wage_calculator/tailwind.config.js`
- Create: `advanced_wage_calculator/postcss.config.js`
- Create: `advanced_wage_calculator/.gitignore`
- Create: `advanced_wage_calculator/src/main.tsx`
- Create: `advanced_wage_calculator/src/App.tsx`
- Create: `advanced_wage_calculator/src/style.css`
- Create: `advanced_wage_calculator/src/lib/utils.ts`

- [ ] **Step 1: Create package.json**

```json
{
  "name": "advanced-wage-calculator",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "dependencies": {
    "@hookform/resolvers": "^3.9.0",
    "@radix-ui/react-checkbox": "^1.1.1",
    "@radix-ui/react-dialog": "^1.1.1",
    "@radix-ui/react-dropdown-menu": "^2.1.1",
    "@radix-ui/react-label": "^2.1.0",
    "@radix-ui/react-popover": "^1.1.1",
    "@radix-ui/react-radio-group": "^1.2.0",
    "@radix-ui/react-select": "^2.1.1",
    "@radix-ui/react-separator": "^1.1.0",
    "@radix-ui/react-slot": "^1.1.0",
    "@radix-ui/react-switch": "^1.1.0",
    "@radix-ui/react-tabs": "^1.1.0",
    "@radix-ui/react-tooltip": "^1.1.2",
    "@tanstack/react-query": "^5.51.11",
    "class-variance-authority": "^0.7.0",
    "clsx": "^2.1.1",
    "date-fns": "^3.6.0",
    "firebase": "^10.12.0",
    "lucide-react": "^0.407.0",
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "react-hook-form": "^7.52.1",
    "react-router-dom": "^6.26.0",
    "sonner": "^1.5.0",
    "tailwind-merge": "^2.4.0",
    "tailwindcss-animate": "^1.0.7",
    "write-excel-file": "^1.4.25",
    "zod": "^3.23.8"
  },
  "devDependencies": {
    "@types/node": "^20.14.0",
    "@types/react": "^18.3.3",
    "@types/react-dom": "^18.3.0",
    "@vitejs/plugin-react": "^4.3.1",
    "autoprefixer": "^10.4.19",
    "postcss": "^8.4.39",
    "tailwindcss": "^3.4.4",
    "typescript": "^5.5.3",
    "vite": "^5.4.0",
    "vitest": "^2.1.0"
  }
}
```

- [ ] **Step 2: Create vite.config.ts**

```ts
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
```

- [ ] **Step 3: Create tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "lib": ["ES2020", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,
    "skipLibCheck": true,
    "isolatedModules": true,
    "resolveJsonModule": true,
    "esModuleInterop": true,
    "allowSyntheticDefaultImports": true,
    "noEmit": true,
    "types": ["vite/client", "node"],
    "baseUrl": ".",
    "paths": { "@/*": ["src/*"] }
  },
  "include": ["src", "vite.config.ts", "presets"]
}
```

- [ ] **Step 4: Create index.html, main.tsx, App.tsx, style.css, utils.ts**

`index.html`:

```html
<!doctype html>
<html lang="ko">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>급여 계산기 (고급)</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

`src/main.tsx`:

```tsx
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./style.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
```

`src/App.tsx` (placeholder, replaced in Plan 2):

```tsx
export default function App() {
  return <div className="p-6 text-lg">급여 계산기 (고급) — 준비 중</div>;
}
```

`src/style.css` (copy the `:root` and `.dark` variable blocks from `wage_calculator/src/style.css` so the shadcn components keep their colors; the shape is):

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  :root {
    --background: 0 0% 100%;
    --foreground: 222.2 84% 4.9%;
    --card: 0 0% 100%;
    --card-foreground: 222.2 84% 4.9%;
    --popover: 0 0% 100%;
    --popover-foreground: 222.2 84% 4.9%;
    --primary: 142 72% 29%;
    --primary-foreground: 0 0% 100%;
    --secondary: 210 40% 96.1%;
    --secondary-foreground: 222.2 47.4% 11.2%;
    --muted: 210 40% 96.1%;
    --muted-foreground: 215.4 16.3% 46.9%;
    --accent: 210 40% 96.1%;
    --accent-foreground: 222.2 47.4% 11.2%;
    --destructive: 0 84.2% 60.2%;
    --destructive-foreground: 210 40% 98%;
    --border: 214.3 31.8% 91.4%;
    --input: 214.3 31.8% 91.4%;
    --ring: 142 72% 29%;
    --radius: 0.5rem;
  }
  * { @apply border-border; }
  body { @apply bg-background text-foreground; }
}
```

`src/lib/utils.ts`:

```ts
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
```

- [ ] **Step 5: Create tailwind.config.js, postcss.config.js, .gitignore**

`tailwind.config.js`: copy `wage_calculator/tailwind.config.js` verbatim, then change `content` to `["./index.html", "./src/**/*.{ts,tsx}"]`.

`postcss.config.js`:

```js
export default {
  plugins: { tailwindcss: {}, autoprefixer: {} },
};
```

`.gitignore`:

```
node_modules
dist
.env*
src/data/config.ts
```

- [ ] **Step 6: Install and verify**

Run: `cd advanced_wage_calculator && npm install && npm run typecheck && npx vitest run`
Expected: install succeeds, typecheck prints nothing, vitest reports "No test files found" and exits 0 (or exit 1 with that message on some versions; either is fine at this step).

- [ ] **Step 7: Commit**

```bash
git add advanced_wage_calculator
git commit -m "feat(advanced): scaffold Vite + React + TypeScript app

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 2: Engine types and time helpers

**Files:**
- Create: `advanced_wage_calculator/src/engine/types.ts`
- Create: `advanced_wage_calculator/src/engine/time.ts`
- Test: `advanced_wage_calculator/src/engine/__tests__/time.test.ts`

- [ ] **Step 1: Write types.ts**

```ts
// Domain types for the pay engine. Dates are "YYYY-MM-DD", clock times "HH:mm",
// weekdays 0 (Sunday) .. 6 (Saturday). This file holds no logic.

export type DayType = "weekday" | "weekend" | "holiday" | "laborday" | "restday" | (string & {});

export const FIXED_DAY_TYPES = ["weekday", "weekend", "holiday", "laborday", "restday"] as const;

export type RateBase = "workerWage" | "minimumWage";

export type RuleCategory = "BASE" | "OVERTIME" | "NIGHT" | "HOLIDAY" | "WEEKLY_REST" | "PAID_HOLIDAY";
export type SegmentCategory = "BASE" | "OVERTIME" | "NIGHT" | "HOLIDAY";

export interface WeekDefinition {
  mode: "weekday" | "date";
  startWeekday: number;
  startDayOfMonth: number;
  remainder: "separate" | "merge";
  monthAttribution: "weekStart" | "weekEnd" | "majority";
  hourLimitWarning: number | null;
}

export interface CustomDayType {
  id: string;
  label: string;
  color: string;
}

export interface DayCalendar {
  weekendWeekdays: number[];
  overrides: Record<string, DayType>;
  customTypes: CustomDayType[];
}

export type Condition =
  | { kind: "timeOfDay"; from: string; to: string }
  | { kind: "dayType"; in: DayType[] }
  | { kind: "weekday"; in: number[] }
  | { kind: "beyondContractDaily" }
  | { kind: "beyondContractWeekly" }
  | { kind: "beyondHoursDaily"; hours: number }
  | { kind: "withinHoursDaily"; hours: number }
  | { kind: "beyondHoursWeekly"; hours: number }
  | { kind: "weeklyContractedHours"; op: ">=" | "<"; hours: number };

export interface Effect {
  mode: "multiplier" | "addon";
  value: number;
  rateBase: RateBase;
}

export interface RuleBase {
  id: string;
  name: string;
  builtin: boolean;
  description?: string;
}

export interface SegmentRule extends RuleBase {
  category: SegmentCategory;
  conditions: Condition[];
  effect: Effect;
}

export interface WeeklyRestRule extends RuleBase {
  category: "WEEKLY_REST";
  basis: "contracted" | "actual";
  minWeeklyHours: number;
  requireAttendance: boolean;
  requireEmployedThroughRestDay: boolean;
  capHours: number | null;
  divisor: number;
  unitHours: number;
  rateBase: RateBase;
  multiplier: number;
}

export interface PaidHolidayRule extends RuleBase {
  category: "PAID_HOLIDAY";
  dayTypes: DayType[];
  requireScheduledDay: boolean;
  minWeeklyContractedHours: number | null;
  hoursBasis: "contractedThatDay" | "fixed";
  fixedHours: number | null;
  rateBase: RateBase;
  multiplier: number;
}

export type Rule = SegmentRule | WeeklyRestRule | PaidHolidayRule;

export interface Config {
  id: string;
  name: string;
  description?: string;
  builtin: boolean;
  schemaVersion: 1;
  minimumWage: number;
  week: WeekDefinition;
  calendar: DayCalendar;
  rules: Rule[];
}

export interface ContractDay {
  start: string;
  end: string;
  breakMinutes: number;
}

export interface Worker {
  id: string;
  name: string;
  hourlyWage: number;
  startDate: string | null;
  endDate: string | null;
  restWeekday: number | null;
  contract: Record<number, ContractDay | null>;
  active: boolean;
}

export interface Shift {
  id: string;
  workerId: string;
  date: string;
  start: string;
  end: string;
  breaks: { start: string; end: string }[];
  kind: "work" | "leave";
  note?: string;
}

export interface PayLine {
  category: RuleCategory;
  ruleId: string;
  ruleName: string;
  date?: string;
  weekId?: string;
  hours: number;
  ratePerHour: number;
  amount: number;
}

export interface WorkerPayResult {
  workerId: string;
  lines: PayLine[];
  totals: Record<RuleCategory, number>;
  hours: Record<SegmentCategory, number>;
  gross: number;
  warnings: string[];
}

export interface Week {
  id: string;
  start: string;
  end: string;
}

export interface PayPeriod {
  year: number;
  month: number;
  start: string;
  end: string;
  weeks: Week[];
}

export interface MonthlyPayResult {
  period: PayPeriod;
  workers: WorkerPayResult[];
  totalGross: number;
}

export const UNKNOWN_WORKER_ID = "__unknown__";
export const FLOOR_RULE_ID = "__floor__";
```

- [ ] **Step 2: Write the failing time test**

`src/engine/__tests__/time.test.ts`:

```ts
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
```

- [ ] **Step 3: Run it to verify it fails**

Run: `npx vitest run src/engine/__tests__/time.test.ts`
Expected: FAIL, cannot find module `../time`.

- [ ] **Step 4: Write time.ts**

```ts
export const DAY = 1440;

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export function minutesOfDay(abs: number): number {
  return ((abs % DAY) + DAY) % DAY;
}

export function toClock(abs: number): string {
  const m = minutesOfDay(abs);
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}
```

- [ ] **Step 5: Run the test**

Run: `npx vitest run src/engine/__tests__/time.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 6: Commit**

```bash
git add advanced_wage_calculator/src/engine
git commit -m "feat(engine): domain types and time helpers

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 3: Pay period and weeks

**Files:**
- Create: `advanced_wage_calculator/src/engine/week.ts`
- Test: `advanced_wage_calculator/src/engine/__tests__/week.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { computePeriod, weekForDate } from "../week";
import type { WeekDefinition } from "../types";

const weekday = (over: Partial<WeekDefinition> = {}): WeekDefinition => ({
  mode: "weekday",
  startWeekday: 1,
  startDayOfMonth: 1,
  remainder: "separate",
  monthAttribution: "weekEnd",
  hourLimitWarning: null,
  ...over,
});

const date = (over: Partial<WeekDefinition> = {}): WeekDefinition => ({
  mode: "date",
  startWeekday: 1,
  startDayOfMonth: 1,
  remainder: "separate",
  monthAttribution: "weekEnd",
  hourLimitWarning: null,
  ...over,
});

describe("computePeriod, weekday mode", () => {
  it("weekEnd: October 2026 owns the four Monday weeks ending in October", () => {
    const p = computePeriod(weekday(), 2026, 10);
    expect(p.weeks.map((w) => w.id)).toEqual(["2026-09-28", "2026-10-05", "2026-10-12", "2026-10-19"]);
    expect(p.start).toBe("2026-09-28");
    expect(p.end).toBe("2026-10-25");
  });
  it("weekStart: owns weeks starting in October", () => {
    const p = computePeriod(weekday({ monthAttribution: "weekStart" }), 2026, 10);
    expect(p.weeks.map((w) => w.id)).toEqual(["2026-10-05", "2026-10-12", "2026-10-19", "2026-10-26"]);
    expect(p.end).toBe("2026-11-01");
  });
  it("majority: owns weeks with four or more October days", () => {
    const p = computePeriod(weekday({ monthAttribution: "majority" }), 2026, 10);
    expect(p.weeks.map((w) => w.id)).toEqual([
      "2026-09-28", "2026-10-05", "2026-10-12", "2026-10-19", "2026-10-26",
    ]);
  });
  it("Sunday start: October 2026 owns five weeks under weekEnd", () => {
    const p = computePeriod(weekday({ startWeekday: 0 }), 2026, 10);
    expect(p.weeks[0]).toEqual({ id: "2026-09-27", start: "2026-09-27", end: "2026-10-03" });
    expect(p.weeks).toHaveLength(5);
    expect(p.end).toBe("2026-10-31");
  });
  it("year boundary: the week of 28 Dec 2026 belongs to January 2027 under weekEnd", () => {
    const dec = computePeriod(weekday(), 2026, 12);
    const jan = computePeriod(weekday(), 2027, 1);
    expect(dec.weeks.map((w) => w.id)).not.toContain("2026-12-28");
    expect(jan.weeks[0].id).toBe("2026-12-28");
  });
});

describe("computePeriod, date mode", () => {
  it("start day 1, separate: five blocks with a three-day tail", () => {
    const p = computePeriod(date(), 2026, 10);
    expect(p.start).toBe("2026-10-01");
    expect(p.end).toBe("2026-10-31");
    expect(p.weeks.map((w) => [w.start, w.end])).toEqual([
      ["2026-10-01", "2026-10-07"],
      ["2026-10-08", "2026-10-14"],
      ["2026-10-15", "2026-10-21"],
      ["2026-10-22", "2026-10-28"],
      ["2026-10-29", "2026-10-31"],
    ]);
  });
  it("start day 1, merge: the tail joins the previous block", () => {
    const p = computePeriod(date({ remainder: "merge" }), 2026, 10);
    expect(p.weeks).toHaveLength(4);
    expect(p.weeks[3]).toEqual({ id: "2026-10-22", start: "2026-10-22", end: "2026-10-31" });
  });
  it("start day 15: the period runs to the 14th of the next month", () => {
    const p = computePeriod(date({ startDayOfMonth: 15 }), 2026, 10);
    expect(p.start).toBe("2026-10-15");
    expect(p.end).toBe("2026-11-14");
    expect(p.weeks[2]).toEqual({ id: "2026-10-29", start: "2026-10-29", end: "2026-11-04" });
    expect(p.weeks.at(-1)).toEqual({ id: "2026-11-12", start: "2026-11-12", end: "2026-11-14" });
  });
});

describe("weekForDate", () => {
  it("finds the containing week or undefined", () => {
    const p = computePeriod(weekday(), 2026, 10);
    expect(weekForDate(p, "2026-10-04")?.id).toBe("2026-09-28");
    expect(weekForDate(p, "2026-10-05")?.id).toBe("2026-10-05");
    expect(weekForDate(p, "2026-10-26")).toBeUndefined();
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/engine/__tests__/week.test.ts`
Expected: FAIL, cannot find module `../week`.

- [ ] **Step 3: Write week.ts**

```ts
import { addDays, addMonths, differenceInCalendarDays, format, getDay, parseISO, subDays } from "date-fns";
import type { PayPeriod, Week, WeekDefinition } from "./types";

const fmt = (d: Date) => format(d, "yyyy-MM-dd");

export function computePeriod(def: WeekDefinition, year: number, month: number): PayPeriod {
  return def.mode === "weekday" ? weekdayPeriod(def, year, month) : datePeriod(def, year, month);
}

function weekdayPeriod(def: WeekDefinition, year: number, month: number): PayPeriod {
  const monthStart = new Date(year, month - 1, 1);
  const monthEnd = subDays(addMonths(monthStart, 1), 1);
  let cursor = monthStart;
  while (getDay(cursor) !== def.startWeekday) cursor = subDays(cursor, 1);
  const weeks: Week[] = [];
  while (cursor <= monthEnd) {
    const end = addDays(cursor, 6);
    if (owns(def.monthAttribution, cursor, end, month)) {
      weeks.push({ id: fmt(cursor), start: fmt(cursor), end: fmt(end) });
    }
    cursor = addDays(cursor, 7);
  }
  return { year, month, start: weeks[0].start, end: weeks[weeks.length - 1].end, weeks };
}

function owns(attr: WeekDefinition["monthAttribution"], start: Date, end: Date, month: number): boolean {
  switch (attr) {
    case "weekStart":
      return start.getMonth() + 1 === month;
    case "weekEnd":
      return end.getMonth() + 1 === month;
    case "majority": {
      let n = 0;
      for (let i = 0; i < 7; i++) if (addDays(start, i).getMonth() + 1 === month) n++;
      return n >= 4;
    }
  }
}

function datePeriod(def: WeekDefinition, year: number, month: number): PayPeriod {
  const start = new Date(year, month - 1, def.startDayOfMonth);
  const end = subDays(addMonths(start, 1), 1);
  const weeks: Week[] = [];
  let cursor = start;
  while (cursor <= end) {
    let wEnd = addDays(cursor, 6);
    if (wEnd > end) wEnd = end;
    weeks.push({ id: fmt(cursor), start: fmt(cursor), end: fmt(wEnd) });
    cursor = addDays(wEnd, 1);
  }
  if (def.remainder === "merge" && weeks.length > 1) {
    const last = weeks[weeks.length - 1];
    const length = differenceInCalendarDays(parseISO(last.end), parseISO(last.start)) + 1;
    if (length < 7) {
      weeks.pop();
      weeks[weeks.length - 1].end = last.end;
    }
  }
  return { year, month, start: fmt(start), end: fmt(end), weeks };
}

export function weekForDate(period: PayPeriod, date: string): Week | undefined {
  return period.weeks.find((w) => w.start <= date && date <= w.end);
}

export function datesBetween(start: string, end: string): string[] {
  const out: string[] = [];
  let d = parseISO(start);
  const last = parseISO(end);
  while (d <= last) {
    out.push(fmt(d));
    d = addDays(d, 1);
  }
  return out;
}

export function weekdayOf(date: string): number {
  return getDay(parseISO(date));
}
```

- [ ] **Step 4: Run the test**

Run: `npx vitest run src/engine/__tests__/week.test.ts`
Expected: PASS (10 tests).

- [ ] **Step 5: Commit**

```bash
git add advanced_wage_calculator/src/engine
git commit -m "feat(engine): pay period and week computation

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 4: Day types and worker context

**Files:**
- Create: `advanced_wage_calculator/src/engine/dayTypes.ts`
- Create: `advanced_wage_calculator/src/engine/contract.ts`
- Test: `advanced_wage_calculator/src/engine/__tests__/dayTypes.test.ts`
- Test: `advanced_wage_calculator/src/engine/__tests__/contract.test.ts`

- [ ] **Step 1: Write the failing tests**

`dayTypes.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { resolveDayType } from "../dayTypes";
import type { DayCalendar } from "../types";

const calendar: DayCalendar = {
  weekendWeekdays: [0, 6],
  overrides: { "2026-10-09": "holiday", "2026-05-01": "laborday" },
  customTypes: [],
};

describe("resolveDayType", () => {
  it("override wins over everything", () => {
    expect(resolveDayType(calendar, { restWeekday: 5 }, "2026-10-09")).toBe("holiday");
    expect(resolveDayType(calendar, null, "2026-05-01")).toBe("laborday");
  });
  it("rest day beats weekend", () => {
    expect(resolveDayType(calendar, { restWeekday: 0 }, "2026-10-04")).toBe("restday");
  });
  it("weekend then weekday", () => {
    expect(resolveDayType(calendar, { restWeekday: 1 }, "2026-10-03")).toBe("weekend");
    expect(resolveDayType(calendar, null, "2026-10-07")).toBe("weekday");
  });
});
```

`contract.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { buildWorkerContext, contractMinutes, isEmployedOn } from "../contract";
import type { Worker } from "../types";

const worker: Worker = {
  id: "w1",
  name: "A",
  hourlyWage: 10320,
  startDate: "2026-10-01",
  endDate: null,
  restWeekday: 0,
  contract: {
    0: null,
    1: { start: "10:00", end: "16:00", breakMinutes: 30 },
    2: null,
    3: { start: "10:00", end: "16:00", breakMinutes: 30 },
    4: null,
    5: { start: "22:00", end: "03:30", breakMinutes: 0 },
    6: null,
  },
  active: true,
};

describe("contract", () => {
  it("computes contracted minutes, including past midnight", () => {
    expect(contractMinutes(worker.contract[1])).toBe(330);
    expect(contractMinutes(worker.contract[5])).toBe(330);
    expect(contractMinutes(null)).toBe(0);
  });
  it("builds the worker context", () => {
    const ctx = buildWorkerContext(worker);
    expect(ctx.contractedMinutesByWeekday).toEqual([0, 330, 0, 330, 0, 330, 0]);
    expect(ctx.contractedWeeklyMinutes).toBe(990);
    expect(ctx.uncontracted).toBe(false);
  });
  it("flags an uncontracted worker", () => {
    const ctx = buildWorkerContext({ ...worker, contract: {} });
    expect(ctx.uncontracted).toBe(true);
    expect(ctx.contractedWeeklyMinutes).toBe(0);
  });
  it("checks employment range", () => {
    expect(isEmployedOn(worker, "2026-09-30")).toBe(false);
    expect(isEmployedOn(worker, "2026-10-01")).toBe(true);
    expect(isEmployedOn({ ...worker, endDate: "2026-10-15" }, "2026-10-16")).toBe(false);
  });
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run src/engine/__tests__/dayTypes.test.ts src/engine/__tests__/contract.test.ts`
Expected: FAIL, modules not found.

- [ ] **Step 3: Write dayTypes.ts**

```ts
import type { DayCalendar, DayType } from "./types";
import { weekdayOf } from "./week";

export function resolveDayType(
  calendar: DayCalendar,
  worker: { restWeekday: number | null } | null,
  date: string
): DayType {
  const override = calendar.overrides[date];
  if (override) return override;
  const wd = weekdayOf(date);
  if (worker && worker.restWeekday === wd) return "restday";
  if (calendar.weekendWeekdays.includes(wd)) return "weekend";
  return "weekday";
}
```

- [ ] **Step 4: Write contract.ts**

```ts
import { DAY, toMinutes } from "./time";
import type { ContractDay, Worker } from "./types";

export interface WorkerContext {
  worker: Worker;
  contractedMinutesByWeekday: number[];
  contractedWeeklyMinutes: number;
  uncontracted: boolean;
}

export function contractMinutes(day: ContractDay | null | undefined): number {
  if (!day) return 0;
  const s = toMinutes(day.start);
  let e = toMinutes(day.end);
  if (e <= s) e += DAY;
  return Math.max(0, e - s - day.breakMinutes);
}

export function buildWorkerContext(worker: Worker): WorkerContext {
  const byWeekday = [0, 1, 2, 3, 4, 5, 6].map((wd) => contractMinutes(worker.contract[wd]));
  const weekly = byWeekday.reduce((a, b) => a + b, 0);
  return {
    worker,
    contractedMinutesByWeekday: byWeekday,
    contractedWeeklyMinutes: weekly,
    uncontracted: byWeekday.every((m) => m === 0),
  };
}

export function isEmployedOn(worker: Pick<Worker, "startDate" | "endDate">, date: string): boolean {
  if (worker.startDate && date < worker.startDate) return false;
  if (worker.endDate && date > worker.endDate) return false;
  return true;
}
```

- [ ] **Step 5: Run the tests**

Run: `npx vitest run src/engine/__tests__/dayTypes.test.ts src/engine/__tests__/contract.test.ts`
Expected: PASS (7 tests).

- [ ] **Step 6: Commit**

```bash
git add advanced_wage_calculator/src/engine
git commit -m "feat(engine): day types and worker contract context

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 5: Segments

**Files:**
- Create: `advanced_wage_calculator/src/engine/segments.ts`
- Test: `advanced_wage_calculator/src/engine/__tests__/segments.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { buildSegments, collectSegmentOptions, paidIntervals, type SegmentOptions } from "../segments";
import { buildWorkerContext } from "../contract";
import { computePeriod } from "../week";
import type { DayCalendar, Shift, Worker, WeekDefinition, SegmentRule } from "../types";

const week: WeekDefinition = {
  mode: "weekday", startWeekday: 1, startDayOfMonth: 1, remainder: "separate",
  monthAttribution: "weekEnd", hourLimitWarning: null,
};
const period = computePeriod(week, 2026, 10);
const calendar: DayCalendar = { weekendWeekdays: [0, 6], overrides: {}, customTypes: [] };
const worker: Worker = {
  id: "w1", name: "A", hourlyWage: 10320, startDate: null, endDate: null, restWeekday: 0,
  contract: { 2: { start: "17:00", end: "23:00", breakMinutes: 30 } }, active: true,
};
const ctx = buildWorkerContext(worker);
const none: SegmentOptions = { timeWindows: [], dailyThresholds: [], weeklyThresholds: [], useContractDaily: false, useContractWeekly: false };
const shift = (over: Partial<Shift>): Shift => ({
  id: "s", workerId: "w1", date: "2026-10-07", start: "10:00", end: "16:00", breaks: [], kind: "work", ...over,
});

describe("paidIntervals", () => {
  it("subtracts a break", () => {
    expect(paidIntervals(shift({ breaks: [{ start: "12:30", end: "13:00" }] }))).toEqual([
      { s: 600, e: 750 }, { s: 780, e: 960 },
    ]);
  });
  it("handles a shift and break past midnight", () => {
    expect(paidIntervals(shift({ start: "18:00", end: "02:00", breaks: [{ start: "23:30", end: "00:30" }] }))).toEqual([
      { s: 1080, e: 1410 }, { s: 1470, e: 1560 },
    ]);
  });
  it("clips a break that starts before the shift", () => {
    expect(paidIntervals(shift({ start: "10:00", end: "12:00", breaks: [{ start: "09:00", end: "10:30" }] }))).toEqual([
      { s: 630, e: 720 },
    ]);
  });
});

describe("buildSegments", () => {
  it("cuts at time windows and midnight", () => {
    const segs = buildSegments({
      ctx, period, calendar, shifts: [shift({ start: "18:00", end: "02:00" })],
      options: { ...none, timeWindows: [{ from: "22:00", to: "06:00" }] },
    });
    expect(segs.map((s) => [s.startMin, s.endMin])).toEqual([[1080, 1320], [1320, 1440], [1440, 1560]]);
    expect(segs.map((s) => s.dailyBefore)).toEqual([0, 240, 360]);
    expect(segs[0].date).toBe("2026-10-07");
    expect(segs[0].weekId).toBe("2026-10-05");
    expect(segs[0].dayType).toBe("weekday");
  });
  it("cuts at the daily contract threshold measured in paid minutes", () => {
    const segs = buildSegments({
      ctx, period, calendar,
      shifts: [shift({ start: "17:00", end: "01:00", breaks: [{ start: "19:00", end: "19:30" }] })],
      options: { ...none, useContractDaily: true, timeWindows: [{ from: "22:00", to: "06:00" }] },
    });
    // paid: 17:00-19:00 (120) then 19:30-01:00; 330 paid minutes are reached at 23:00
    expect(segs.map((s) => [s.startMin, s.endMin])).toEqual([
      [1020, 1140], [1170, 1320], [1320, 1380], [1380, 1440], [1440, 1500],
    ]);
    expect(segs[3].dailyBefore).toBe(330);
  });
  it("accumulates daily and weekly minutes across shifts", () => {
    const segs = buildSegments({
      ctx, period, calendar,
      shifts: [
        shift({ id: "a", date: "2026-10-07", start: "10:00", end: "12:00" }),
        shift({ id: "b", date: "2026-10-07", start: "14:00", end: "16:00" }),
        shift({ id: "c", date: "2026-10-08", start: "10:00", end: "13:00" }),
      ],
      options: { ...none, weeklyThresholds: [300] },
    });
    expect(segs.map((s) => [s.shiftId, s.dailyBefore, s.weeklyBefore, s.minutes])).toEqual([
      ["a", 0, 0, 120], ["b", 120, 120, 120], ["c", 0, 240, 60], ["c", 60, 300, 120],
    ]);
  });
  it("skips leave shifts and shifts outside the period", () => {
    const segs = buildSegments({
      ctx, period, calendar,
      shifts: [shift({ kind: "leave" }), shift({ date: "2026-11-03" })],
      options: none,
    });
    expect(segs).toEqual([]);
  });
});

describe("collectSegmentOptions", () => {
  it("gathers windows and thresholds from rules", () => {
    const rules: SegmentRule[] = [
      { id: "1", name: "n", builtin: false, category: "NIGHT", conditions: [{ kind: "timeOfDay", from: "22:00", to: "06:00" }], effect: { mode: "addon", value: 0.5, rateBase: "workerWage" } },
      { id: "2", name: "h", builtin: false, category: "HOLIDAY", conditions: [{ kind: "withinHoursDaily", hours: 8 }, { kind: "beyondContractDaily" }], effect: { mode: "multiplier", value: 1.5, rateBase: "workerWage" } },
      { id: "3", name: "o", builtin: false, category: "OVERTIME", conditions: [{ kind: "beyondHoursWeekly", hours: 40 }, { kind: "beyondContractWeekly" }], effect: { mode: "multiplier", value: 1.5, rateBase: "workerWage" } },
    ];
    expect(collectSegmentOptions(rules)).toEqual({
      timeWindows: [{ from: "22:00", to: "06:00" }],
      dailyThresholds: [480],
      weeklyThresholds: [2400],
      useContractDaily: true,
      useContractWeekly: true,
    });
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/engine/__tests__/segments.test.ts`
Expected: FAIL, cannot find module `../segments`.

- [ ] **Step 3: Write segments.ts**

```ts
import type { WorkerContext } from "./contract";
import { resolveDayType } from "./dayTypes";
import { DAY, toMinutes } from "./time";
import type { DayCalendar, DayType, PayPeriod, Rule, SegmentRule, Shift } from "./types";
import { weekForDate, weekdayOf } from "./week";

export interface Interval {
  s: number;
  e: number;
}

export interface Segment {
  workerId: string;
  shiftId: string;
  date: string;
  weekId: string;
  dayType: DayType;
  startMin: number;
  endMin: number;
  minutes: number;
  dailyBefore: number;
  weeklyBefore: number;
}

export interface SegmentOptions {
  timeWindows: { from: string; to: string }[];
  dailyThresholds: number[];
  weeklyThresholds: number[];
  useContractDaily: boolean;
  useContractWeekly: boolean;
}

export function isSegmentRule(rule: Rule): rule is SegmentRule {
  return rule.category === "BASE" || rule.category === "OVERTIME" || rule.category === "NIGHT" || rule.category === "HOLIDAY";
}

export function collectSegmentOptions(rules: Rule[]): SegmentOptions {
  const opts: SegmentOptions = { timeWindows: [], dailyThresholds: [], weeklyThresholds: [], useContractDaily: false, useContractWeekly: false };
  const seenWindows = new Set<string>();
  for (const rule of rules) {
    if (!isSegmentRule(rule)) continue;
    for (const c of rule.conditions) {
      switch (c.kind) {
        case "timeOfDay": {
          const key = `${c.from}-${c.to}`;
          if (!seenWindows.has(key)) {
            seenWindows.add(key);
            opts.timeWindows.push({ from: c.from, to: c.to });
          }
          break;
        }
        case "beyondHoursDaily":
        case "withinHoursDaily":
          if (!opts.dailyThresholds.includes(c.hours * 60)) opts.dailyThresholds.push(c.hours * 60);
          break;
        case "beyondHoursWeekly":
          if (!opts.weeklyThresholds.includes(c.hours * 60)) opts.weeklyThresholds.push(c.hours * 60);
          break;
        case "beyondContractDaily":
          opts.useContractDaily = true;
          break;
        case "beyondContractWeekly":
          opts.useContractWeekly = true;
          break;
        default:
          break;
      }
    }
  }
  return opts;
}

export function paidIntervals(shift: Shift): Interval[] {
  const s = toMinutes(shift.start);
  let e = toMinutes(shift.end);
  if (e <= s) e += DAY;
  let intervals: Interval[] = [{ s, e }];
  for (const b of shift.breaks) {
    let bs = toMinutes(b.start);
    let be = toMinutes(b.end);
    // A break more than 12 hours before the shift start is on the next clock day (e.g. 00:30 in an 18:00-02:00 shift);
    // one slightly before the start is an owner typo and is clipped to the shift.
    if (bs < s - 720) bs += DAY;
    if (be <= bs) be += DAY;
    intervals = subtract(intervals, { s: Math.max(bs, s), e: Math.min(be, e) });
  }
  return intervals.filter((i) => i.e > i.s);
}

function subtract(list: Interval[], cut: Interval): Interval[] {
  const out: Interval[] = [];
  for (const i of list) {
    if (cut.e <= i.s || cut.s >= i.e) {
      out.push(i);
      continue;
    }
    if (cut.s > i.s) out.push({ s: i.s, e: cut.s });
    if (cut.e < i.e) out.push({ s: cut.e, e: i.e });
  }
  return out;
}

export function paidMinutes(shift: Shift): number {
  return paidIntervals(shift).reduce((n, i) => n + (i.e - i.s), 0);
}

function instantAtPaidOffset(intervals: Interval[], offset: number): number | undefined {
  let acc = 0;
  for (const i of intervals) {
    const len = i.e - i.s;
    if (offset < acc + len) return i.s + (offset - acc);
    acc += len;
  }
  return undefined;
}

function splitAt(intervals: Interval[], instants: number[]): Interval[] {
  const sorted = [...new Set(instants)].sort((a, b) => a - b);
  const out: Interval[] = [];
  for (const i of intervals) {
    let cursor = i.s;
    for (const t of sorted) {
      if (t > cursor && t < i.e) {
        out.push({ s: cursor, e: t });
        cursor = t;
      }
    }
    out.push({ s: cursor, e: i.e });
  }
  return out;
}

export function buildSegments(args: {
  ctx: WorkerContext;
  shifts: Shift[];
  period: PayPeriod;
  calendar: DayCalendar;
  options: SegmentOptions;
}): Segment[] {
  const { ctx, period, calendar, options } = args;
  const shifts = args.shifts
    .filter((s) => s.workerId === ctx.worker.id && s.kind === "work")
    .sort((a, b) => (a.date === b.date ? a.start.localeCompare(b.start) : a.date.localeCompare(b.date)));

  const dailyPaid = new Map<string, number>();
  const weeklyPaid = new Map<string, number>();
  const segments: Segment[] = [];

  for (const shift of shifts) {
    const week = weekForDate(period, shift.date);
    if (!week) continue;
    const intervals = paidIntervals(shift);
    const total = intervals.reduce((n, i) => n + (i.e - i.s), 0);
    if (total === 0) continue;

    const dailyBefore0 = dailyPaid.get(shift.date) ?? 0;
    const weeklyBefore0 = weeklyPaid.get(week.id) ?? 0;

    const instants: number[] = [0, DAY, 2 * DAY];
    for (const w of options.timeWindows) {
      const f = toMinutes(w.from);
      const t = toMinutes(w.to);
      instants.push(f, t, f + DAY, t + DAY);
    }
    const dailyThresholds = [...options.dailyThresholds];
    if (options.useContractDaily) dailyThresholds.push(ctx.contractedMinutesByWeekday[weekdayOf(shift.date)]);
    const weeklyThresholds = [...options.weeklyThresholds];
    if (options.useContractWeekly) weeklyThresholds.push(ctx.contractedWeeklyMinutes);
    for (const t of dailyThresholds) {
      const off = t - dailyBefore0;
      if (off > 0 && off < total) {
        const at = instantAtPaidOffset(intervals, off);
        if (at !== undefined) instants.push(at);
      }
    }
    for (const t of weeklyThresholds) {
      const off = t - weeklyBefore0;
      if (off > 0 && off < total) {
        const at = instantAtPaidOffset(intervals, off);
        if (at !== undefined) instants.push(at);
      }
    }

    const dayType = resolveDayType(calendar, ctx.worker, shift.date);
    let paidSoFar = 0;
    for (const piece of splitAt(intervals, instants)) {
      const minutes = piece.e - piece.s;
      segments.push({
        workerId: ctx.worker.id,
        shiftId: shift.id,
        date: shift.date,
        weekId: week.id,
        dayType,
        startMin: piece.s,
        endMin: piece.e,
        minutes,
        dailyBefore: dailyBefore0 + paidSoFar,
        weeklyBefore: weeklyBefore0 + paidSoFar,
      });
      paidSoFar += minutes;
    }
    dailyPaid.set(shift.date, dailyBefore0 + total);
    weeklyPaid.set(week.id, weeklyBefore0 + total);
  }
  return segments;
}
```

- [ ] **Step 4: Run the test**

Run: `npx vitest run src/engine/__tests__/segments.test.ts`
Expected: PASS (8 tests).

- [ ] **Step 5: Commit**

```bash
git add advanced_wage_calculator/src/engine
git commit -m "feat(engine): slice shifts into tagged segments

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 6: Condition matching and segment resolution

**Files:**
- Create: `advanced_wage_calculator/src/engine/resolve.ts`
- Test: `advanced_wage_calculator/src/engine/__tests__/resolve.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { matchesCondition, resolveSegment } from "../resolve";
import { buildWorkerContext } from "../contract";
import type { Segment } from "../segments";
import type { SegmentRule, Worker } from "../types";

const worker: Worker = {
  id: "w1", name: "A", hourlyWage: 11000, startDate: null, endDate: null, restWeekday: 0,
  contract: { 1: { start: "10:00", end: "16:00", breakMinutes: 30 }, 3: { start: "10:00", end: "16:00", breakMinutes: 30 } },
  active: true,
};
const ctx = buildWorkerContext(worker);
const seg = (over: Partial<Segment>): Segment => ({
  workerId: "w1", shiftId: "s", date: "2026-10-05", weekId: "2026-10-05", dayType: "weekday",
  startMin: 1320, endMin: 1440, minutes: 120, dailyBefore: 0, weeklyBefore: 0, ...over,
});
const rule = (over: Partial<SegmentRule>): SegmentRule => ({
  id: "r", name: "rule", builtin: false, category: "BASE", conditions: [],
  effect: { mode: "multiplier", value: 1, rateBase: "workerWage" }, ...over,
});

describe("matchesCondition", () => {
  it("timeOfDay with a wrapping window", () => {
    const c = { kind: "timeOfDay", from: "22:00", to: "06:00" } as const;
    expect(matchesCondition(c, seg({ startMin: 1320, endMin: 1440, minutes: 120 }), ctx)).toBe(true);
    expect(matchesCondition(c, seg({ startMin: 1440, endMin: 1560, minutes: 120 }), ctx)).toBe(true);
    expect(matchesCondition(c, seg({ startMin: 1200, endMin: 1320, minutes: 120 }), ctx)).toBe(false);
  });
  it("timeOfDay with a plain window", () => {
    const c = { kind: "timeOfDay", from: "09:00", to: "18:00" } as const;
    expect(matchesCondition(c, seg({ startMin: 600, endMin: 720, minutes: 120 }), ctx)).toBe(true);
    expect(matchesCondition(c, seg({ startMin: 1020, endMin: 1140, minutes: 120 }), ctx)).toBe(false);
  });
  it("dayType and weekday", () => {
    expect(matchesCondition({ kind: "dayType", in: ["holiday", "restday"] }, seg({ dayType: "restday" }), ctx)).toBe(true);
    expect(matchesCondition({ kind: "dayType", in: ["holiday"] }, seg({ dayType: "weekend" }), ctx)).toBe(false);
    expect(matchesCondition({ kind: "weekday", in: [1] }, seg({ date: "2026-10-05" }), ctx)).toBe(true);
    expect(matchesCondition({ kind: "weekday", in: [0] }, seg({ date: "2026-10-05" }), ctx)).toBe(false);
  });
  it("contract thresholds; a non-contracted weekday is beyond from the first minute", () => {
    expect(matchesCondition({ kind: "beyondContractDaily" }, seg({ date: "2026-10-05", dailyBefore: 329 }), ctx)).toBe(false);
    expect(matchesCondition({ kind: "beyondContractDaily" }, seg({ date: "2026-10-05", dailyBefore: 330 }), ctx)).toBe(true);
    expect(matchesCondition({ kind: "beyondContractDaily" }, seg({ date: "2026-10-06", dailyBefore: 0 }), ctx)).toBe(true);
    expect(matchesCondition({ kind: "beyondContractWeekly" }, seg({ weeklyBefore: 660 }), ctx)).toBe(true);
    expect(matchesCondition({ kind: "beyondContractWeekly" }, seg({ weeklyBefore: 600 }), ctx)).toBe(false);
  });
  it("contract thresholds never match an uncontracted worker", () => {
    const bare = buildWorkerContext({ ...worker, contract: {} });
    expect(matchesCondition({ kind: "beyondContractDaily" }, seg({ dailyBefore: 0 }), bare)).toBe(false);
    expect(matchesCondition({ kind: "beyondContractWeekly" }, seg({ weeklyBefore: 0 }), bare)).toBe(false);
  });
  it("fixed hour thresholds", () => {
    expect(matchesCondition({ kind: "beyondHoursDaily", hours: 8 }, seg({ dailyBefore: 480 }), ctx)).toBe(true);
    expect(matchesCondition({ kind: "withinHoursDaily", hours: 8 }, seg({ dailyBefore: 360, minutes: 120 }), ctx)).toBe(true);
    expect(matchesCondition({ kind: "withinHoursDaily", hours: 8 }, seg({ dailyBefore: 420, minutes: 120 }), ctx)).toBe(false);
    expect(matchesCondition({ kind: "beyondHoursWeekly", hours: 40 }, seg({ weeklyBefore: 2400 }), ctx)).toBe(true);
  });
  it("weeklyContractedHours compares the contract", () => {
    expect(matchesCondition({ kind: "weeklyContractedHours", op: ">=", hours: 11 }, seg({}), ctx)).toBe(true);
    expect(matchesCondition({ kind: "weeklyContractedHours", op: "<", hours: 11 }, seg({}), ctx)).toBe(false);
  });
});

describe("resolveSegment", () => {
  it("floors at 1.0 x worker wage when nothing matches", () => {
    const lines = resolveSegment(seg({ minutes: 120 }), [], ctx, 10320);
    expect(lines).toEqual([
      { category: "BASE", ruleId: "__floor__", ruleName: "기본", date: "2026-10-05", hours: 2, ratePerHour: 11000, amount: 22000 },
    ]);
  });
  it("highest won-per-hour multiplier wins and add-ons stack", () => {
    const rules = [
      rule({ id: "base", category: "BASE" }),
      rule({ id: "ot", category: "OVERTIME", conditions: [{ kind: "beyondHoursDaily", hours: 8 }], effect: { mode: "multiplier", value: 1.5, rateBase: "workerWage" } }),
      rule({ id: "hol", category: "HOLIDAY", conditions: [{ kind: "dayType", in: ["holiday"] }, { kind: "beyondHoursDaily", hours: 8 }], effect: { mode: "multiplier", value: 2, rateBase: "workerWage" } }),
      rule({ id: "night", category: "NIGHT", conditions: [{ kind: "timeOfDay", from: "22:00", to: "06:00" }], effect: { mode: "addon", value: 0.5, rateBase: "workerWage" } }),
    ];
    const lines = resolveSegment(seg({ dayType: "holiday", dailyBefore: 480, minutes: 60, startMin: 1320, endMin: 1380 }), rules, ctx, 10320);
    expect(lines.map((l) => [l.ruleId, l.amount])).toEqual([["hol", 22000], ["night", 5500]]);
  });
  it("a minimum-wage multiplier can beat the worker's own base", () => {
    const rules = [
      rule({ id: "base", category: "BASE" }),
      rule({ id: "night", category: "NIGHT", conditions: [{ kind: "timeOfDay", from: "22:00", to: "06:00" }], effect: { mode: "multiplier", value: 1.5, rateBase: "minimumWage" } }),
    ];
    const lines = resolveSegment(seg({ minutes: 60, startMin: 1320, endMin: 1380 }), rules, ctx, 10320);
    expect(lines).toHaveLength(1);
    expect(lines[0].ruleId).toBe("night");
    expect(lines[0].ratePerHour).toBe(15480);
  });
  it("ties go to the earlier rule", () => {
    const rules = [
      rule({ id: "first", category: "OVERTIME", effect: { mode: "multiplier", value: 1.5, rateBase: "workerWage" } }),
      rule({ id: "second", category: "HOLIDAY", effect: { mode: "multiplier", value: 1.5, rateBase: "workerWage" } }),
    ];
    expect(resolveSegment(seg({ minutes: 60 }), rules, ctx, 10320)[0].ruleId).toBe("first");
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/engine/__tests__/resolve.test.ts`
Expected: FAIL, cannot find module `../resolve`.

- [ ] **Step 3: Write resolve.ts**

```ts
import type { WorkerContext } from "./contract";
import type { Segment } from "./segments";
import { DAY, toMinutes } from "./time";
import { FLOOR_RULE_ID, type Condition, type PayLine, type RateBase, type SegmentRule } from "./types";
import { weekdayOf } from "./week";

export function rateFor(base: RateBase, ctx: WorkerContext, minimumWage: number): number {
  return base === "minimumWage" ? minimumWage : ctx.worker.hourlyWage;
}

export function matchesCondition(c: Condition, seg: Segment, ctx: WorkerContext): boolean {
  switch (c.kind) {
    case "timeOfDay": {
      const from = toMinutes(c.from);
      const to = toMinutes(c.to);
      const sMod = ((seg.startMin % DAY) + DAY) % DAY;
      const eMod = sMod + seg.minutes;
      if (from === to) return false;
      if (from < to) return sMod >= from && eMod <= to;
      return sMod >= from || eMod <= to;
    }
    case "dayType":
      return c.in.includes(seg.dayType);
    case "weekday":
      return c.in.includes(weekdayOf(seg.date));
    case "beyondContractDaily":
      return !ctx.uncontracted && seg.dailyBefore >= ctx.contractedMinutesByWeekday[weekdayOf(seg.date)];
    case "beyondContractWeekly":
      return !ctx.uncontracted && seg.weeklyBefore >= ctx.contractedWeeklyMinutes;
    case "beyondHoursDaily":
      return seg.dailyBefore >= c.hours * 60;
    case "withinHoursDaily":
      return seg.dailyBefore + seg.minutes <= c.hours * 60;
    case "beyondHoursWeekly":
      return seg.weeklyBefore >= c.hours * 60;
    case "weeklyContractedHours": {
      const h = ctx.contractedWeeklyMinutes / 60;
      return c.op === ">=" ? h >= c.hours : h < c.hours;
    }
  }
}

export function matchesRule(rule: SegmentRule, seg: Segment, ctx: WorkerContext): boolean {
  return rule.conditions.every((c) => matchesCondition(c, seg, ctx));
}

export function resolveSegment(seg: Segment, rules: SegmentRule[], ctx: WorkerContext, minimumWage: number): PayLine[] {
  const hours = seg.minutes / 60;
  let winner: { rule: SegmentRule; rate: number } | null = null;
  const addons: { rule: SegmentRule; rate: number }[] = [];

  for (const rule of rules) {
    if (!matchesRule(rule, seg, ctx)) continue;
    const rate = rule.effect.value * rateFor(rule.effect.rateBase, ctx, minimumWage);
    if (rule.effect.mode === "multiplier") {
      if (!winner || rate > winner.rate) winner = { rule, rate };
    } else {
      addons.push({ rule, rate });
    }
  }

  const lines: PayLine[] = [];
  if (winner) {
    lines.push({
      category: winner.rule.category, ruleId: winner.rule.id, ruleName: winner.rule.name,
      date: seg.date, hours, ratePerHour: winner.rate, amount: hours * winner.rate,
    });
  } else {
    const rate = ctx.worker.hourlyWage;
    lines.push({ category: "BASE", ruleId: FLOOR_RULE_ID, ruleName: "기본", date: seg.date, hours, ratePerHour: rate, amount: hours * rate });
  }
  for (const a of addons) {
    lines.push({
      category: a.rule.category, ruleId: a.rule.id, ruleName: a.rule.name,
      date: seg.date, hours, ratePerHour: a.rate, amount: hours * a.rate,
    });
  }
  return lines;
}
```

- [ ] **Step 4: Run the test**

Run: `npx vitest run src/engine/__tests__/resolve.test.ts`
Expected: PASS (11 tests).

- [ ] **Step 5: Commit**

```bash
git add advanced_wage_calculator/src/engine
git commit -m "feat(engine): condition matching and segment rule resolution

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 7: Weekly rest

**Files:**
- Create: `advanced_wage_calculator/src/engine/weeklyRest.ts`
- Test: `advanced_wage_calculator/src/engine/__tests__/weeklyRest.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { weeklyRestLines } from "../weeklyRest";
import { buildWorkerContext } from "../contract";
import { computePeriod } from "../week";
import type { Shift, WeekDefinition, WeeklyRestRule, Worker } from "../types";

const week: WeekDefinition = {
  mode: "weekday", startWeekday: 1, startDayOfMonth: 1, remainder: "separate",
  monthAttribution: "weekEnd", hourLimitWarning: null,
};
const period = computePeriod(week, 2026, 10); // weeks 09-28, 10-05, 10-12, 10-19
const legal: WeeklyRestRule = {
  id: "wr", name: "주휴", builtin: true, category: "WEEKLY_REST", basis: "contracted", minWeeklyHours: 15,
  requireAttendance: true, requireEmployedThroughRestDay: true, capHours: 40, divisor: 40, unitHours: 8,
  rateBase: "workerWage", multiplier: 1,
};
const legacy: WeeklyRestRule = {
  ...legal, id: "legacy", basis: "actual", requireAttendance: false, requireEmployedThroughRestDay: false,
  capHours: null, divisor: 5, unitHours: 1, rateBase: "minimumWage",
};
const mwf: Worker = {
  id: "w1", name: "A", hourlyWage: 10320, startDate: null, endDate: null, restWeekday: 0,
  contract: {
    1: { start: "10:00", end: "16:00", breakMinutes: 30 },
    3: { start: "10:00", end: "16:00", breakMinutes: 30 },
    5: { start: "10:00", end: "16:00", breakMinutes: 30 },
  },
  active: true,
};
const work = (date: string, over: Partial<Shift> = {}): Shift => ({
  id: date, workerId: "w1", date, start: "10:00", end: "16:00", breaks: [{ start: "12:30", end: "13:00" }], kind: "work", ...over,
});
const fullMonth = [
  "2026-09-28", "2026-09-30", "2026-10-02", "2026-10-05", "2026-10-07", "2026-10-09",
  "2026-10-12", "2026-10-14", "2026-10-16", "2026-10-19", "2026-10-21", "2026-10-23",
].map((d) => work(d));

describe("weeklyRestLines, legal rule", () => {
  it("pays 16.5/40*8 = 3.3 h for each fully attended week", () => {
    const lines = weeklyRestLines(legal, buildWorkerContext(mwf), period, fullMonth, 10320);
    expect(lines).toHaveLength(4);
    expect(lines[0]).toMatchObject({ category: "WEEKLY_REST", ruleId: "wr", ruleName: "주휴", weekId: "2026-09-28", ratePerHour: 10320 });
    expect(lines[0].hours).toBeCloseTo(3.3, 10);
    expect(lines[0].amount).toBeCloseTo(34056, 6);
  });
  it("forfeits a week with an absence, but a leave entry counts as attended", () => {
    const absent = fullMonth.filter((s) => s.date !== "2026-10-07");
    expect(weeklyRestLines(legal, buildWorkerContext(mwf), period, absent, 10320).map((l) => l.weekId)).toEqual([
      "2026-09-28", "2026-10-12", "2026-10-19",
    ]);
    const leave = [...absent, work("2026-10-07", { kind: "leave" })];
    expect(weeklyRestLines(legal, buildWorkerContext(mwf), period, leave, 10320)).toHaveLength(4);
  });
  it("ignores workers under the minimum and caps at the cap", () => {
    const small = { ...mwf, contract: { 1: mwf.contract[1] } };
    expect(weeklyRestLines(legal, buildWorkerContext(small), period, fullMonth, 10320)).toEqual([]);
    const big: Worker = { ...mwf, contract: Object.fromEntries([1, 2, 3, 4, 5, 6].map((d) => [d, { start: "09:00", end: "18:00", breakMinutes: 60 }])) };
    // 48 contracted hours; only the first week is fully attended, so exactly one line, capped at 40/40*8 = 8 h
    const dates = ["2026-09-28", "2026-09-29", "2026-09-30", "2026-10-01", "2026-10-02", "2026-10-03"];
    const lines = weeklyRestLines(legal, buildWorkerContext(big), period, dates.map((d) => work(d, { start: "09:00", end: "18:00", breaks: [{ start: "12:00", end: "13:00" }] })), 10320);
    expect(lines).toHaveLength(1);
    expect(lines[0].hours).toBe(8);
  });
  it("requires employment through the week's last day", () => {
    const leaving = { ...mwf, endDate: "2026-10-09" };
    const lines = weeklyRestLines(legal, buildWorkerContext(leaving), period, fullMonth, 10320);
    expect(lines.map((l) => l.weekId)).toEqual(["2026-09-28"]);
  });
});

describe("weeklyRestLines, legacy rule", () => {
  it("uses actual hours over 5 at the minimum wage with no attendance check", () => {
    const bare = { ...mwf, contract: {} };
    const shifts = ["2026-10-05", "2026-10-06", "2026-10-07", "2026-10-08", "2026-10-09"].map((d) =>
      work(d, { start: "14:00", end: "23:00", breaks: [] })
    );
    const lines = weeklyRestLines(legacy, buildWorkerContext(bare), period, shifts, 10320);
    expect(lines).toHaveLength(1);
    expect(lines[0].hours).toBe(9);
    expect(lines[0].amount).toBe(9 * 10320);
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/engine/__tests__/weeklyRest.test.ts`
Expected: FAIL, cannot find module `../weeklyRest`.

- [ ] **Step 3: Write weeklyRest.ts**

```ts
import { isEmployedOn, type WorkerContext } from "./contract";
import { rateFor } from "./resolve";
import { paidMinutes } from "./segments";
import type { PayLine, PayPeriod, Shift, WeeklyRestRule } from "./types";
import { datesBetween, weekdayOf } from "./week";

export function weeklyRestLines(
  rule: WeeklyRestRule,
  ctx: WorkerContext,
  period: PayPeriod,
  shifts: Shift[],
  minimumWage: number
): PayLine[] {
  const mine = shifts.filter((s) => s.workerId === ctx.worker.id);
  const lines: PayLine[] = [];

  for (const week of period.weeks) {
    const dates = datesBetween(week.start, week.end);
    const contractedDates = dates.filter(
      (d) => ctx.contractedMinutesByWeekday[weekdayOf(d)] > 0 && isEmployedOn(ctx.worker, d)
    );
    const weekShifts = mine.filter((s) => s.date >= week.start && s.date <= week.end);

    const weekHours =
      rule.basis === "contracted"
        ? contractedDates.reduce((n, d) => n + ctx.contractedMinutesByWeekday[weekdayOf(d)], 0) / 60
        : weekShifts.filter((s) => s.kind === "work").reduce((n, s) => n + paidMinutes(s), 0) / 60;

    if (weekHours < rule.minWeeklyHours) continue;
    if (rule.requireAttendance) {
      if (contractedDates.length === 0) continue;
      const attended = new Set(weekShifts.map((s) => s.date));
      if (!contractedDates.every((d) => attended.has(d))) continue;
    }
    if (rule.requireEmployedThroughRestDay && ctx.worker.endDate && ctx.worker.endDate < week.end) continue;
    if (rule.requireEmployedThroughRestDay && ctx.worker.startDate && ctx.worker.startDate > week.end) continue;

    // "== null" also covers undefined: Firebase drops null fields on write, so a stored rule may come back without capHours.
    const capped = rule.capHours == null ? weekHours : Math.min(weekHours, rule.capHours);
    const restHours = (capped / rule.divisor) * rule.unitHours;
    const rate = rateFor(rule.rateBase, ctx, minimumWage) * rule.multiplier;
    lines.push({
      category: "WEEKLY_REST", ruleId: rule.id, ruleName: rule.name, weekId: week.id,
      hours: restHours, ratePerHour: rate, amount: restHours * rate,
    });
  }
  return lines;
}
```

- [ ] **Step 4: Run the test**

Run: `npx vitest run src/engine/__tests__/weeklyRest.test.ts`
Expected: PASS (5 tests). If the `3.3` comparison fails on floating point, change the assertion to `expect(lines[0].hours).toBeCloseTo(3.3, 10)` and `expect(lines[0].amount).toBeCloseTo(34056, 6)`.

- [ ] **Step 5: Commit**

```bash
git add advanced_wage_calculator/src/engine
git commit -m "feat(engine): weekly rest pay

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 8: Paid holidays

**Files:**
- Create: `advanced_wage_calculator/src/engine/paidHoliday.ts`
- Test: `advanced_wage_calculator/src/engine/__tests__/paidHoliday.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { paidHolidayLines } from "../paidHoliday";
import { buildWorkerContext } from "../contract";
import { computePeriod } from "../week";
import type { DayCalendar, PaidHolidayRule, WeekDefinition, Worker } from "../types";

const week: WeekDefinition = {
  mode: "weekday", startWeekday: 1, startDayOfMonth: 1, remainder: "separate",
  monthAttribution: "weekEnd", hourLimitWarning: null,
};
const period = computePeriod(week, 2026, 10);
const calendar: DayCalendar = {
  weekendWeekdays: [0, 6],
  overrides: { "2026-10-03": "holiday", "2026-10-05": "holiday", "2026-10-09": "holiday" },
  customTypes: [],
};
const rule: PaidHolidayRule = {
  id: "ph", name: "공휴일", builtin: true, category: "PAID_HOLIDAY", dayTypes: ["holiday"],
  requireScheduledDay: true, minWeeklyContractedHours: 15, hoursBasis: "contractedThatDay", fixedHours: null,
  rateBase: "workerWage", multiplier: 1,
};
const worker: Worker = {
  id: "w1", name: "A", hourlyWage: 10320, startDate: null, endDate: null, restWeekday: 0,
  contract: {
    1: { start: "10:00", end: "16:00", breakMinutes: 30 },
    3: { start: "10:00", end: "16:00", breakMinutes: 30 },
    5: { start: "10:00", end: "16:00", breakMinutes: 30 },
  },
  active: true,
};

describe("paidHolidayLines", () => {
  it("pays contracted hours on scheduled holidays only", () => {
    const lines = paidHolidayLines([rule], buildWorkerContext(worker), period, calendar, 10320);
    expect(lines.map((l) => [l.date, l.hours, l.amount])).toEqual([
      ["2026-10-05", 5.5, 5.5 * 10320],
      ["2026-10-09", 5.5, 5.5 * 10320],
    ]);
  });
  it("skips workers under the weekly minimum", () => {
    const small = { ...worker, contract: { 5: worker.contract[5] } };
    expect(paidHolidayLines([rule], buildWorkerContext(small), period, calendar, 10320)).toEqual([]);
  });
  it("without requireScheduledDay a fixed-hours rule pays every matching date", () => {
    const fixed: PaidHolidayRule = { ...rule, id: "fx", requireScheduledDay: false, minWeeklyContractedHours: null, hoursBasis: "fixed", fixedHours: 4 };
    const lines = paidHolidayLines([fixed], buildWorkerContext(worker), period, calendar, 10320);
    expect(lines.map((l) => l.date)).toEqual(["2026-10-03", "2026-10-05", "2026-10-09"]);
    expect(lines[0].hours).toBe(4);
  });
  it("keeps only the highest amount when rules overlap on a date", () => {
    const bigger: PaidHolidayRule = { ...rule, id: "big", multiplier: 2 };
    const lines = paidHolidayLines([rule, bigger], buildWorkerContext(worker), period, calendar, 10320);
    expect(lines.map((l) => l.ruleId)).toEqual(["big", "big"]);
  });
  it("respects the employment range", () => {
    const late = { ...worker, startDate: "2026-10-08" };
    expect(paidHolidayLines([rule], buildWorkerContext(late), period, calendar, 10320).map((l) => l.date)).toEqual(["2026-10-09"]);
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/engine/__tests__/paidHoliday.test.ts`
Expected: FAIL, cannot find module `../paidHoliday`.

- [ ] **Step 3: Write paidHoliday.ts**

```ts
import { isEmployedOn, type WorkerContext } from "./contract";
import { resolveDayType } from "./dayTypes";
import { rateFor } from "./resolve";
import type { DayCalendar, PaidHolidayRule, PayLine, PayPeriod } from "./types";
import { datesBetween, weekdayOf } from "./week";

export function paidHolidayLines(
  rules: PaidHolidayRule[],
  ctx: WorkerContext,
  period: PayPeriod,
  calendar: DayCalendar,
  minimumWage: number
): PayLine[] {
  const best = new Map<string, PayLine>();
  const weeklyHours = ctx.contractedWeeklyMinutes / 60;

  for (const date of datesBetween(period.start, period.end)) {
    const dayType = resolveDayType(calendar, ctx.worker, date);
    const contracted = ctx.contractedMinutesByWeekday[weekdayOf(date)];
    const employed = isEmployedOn(ctx.worker, date);

    for (const rule of rules) {
      if (!rule.dayTypes.includes(dayType)) continue;
      if (!employed) continue;
      if (rule.requireScheduledDay && contracted === 0) continue;
      if (rule.minWeeklyContractedHours != null && weeklyHours < rule.minWeeklyContractedHours) continue;
      const hours = rule.hoursBasis === "contractedThatDay" ? contracted / 60 : rule.fixedHours ?? 0;
      if (hours <= 0) continue;
      const rate = rateFor(rule.rateBase, ctx, minimumWage) * rule.multiplier;
      const line: PayLine = {
        category: "PAID_HOLIDAY", ruleId: rule.id, ruleName: rule.name, date,
        hours, ratePerHour: rate, amount: hours * rate,
      };
      const current = best.get(date);
      if (!current || line.amount > current.amount) best.set(date, line);
    }
  }
  return [...best.values()].sort((a, b) => a.date!.localeCompare(b.date!));
}
```

- [ ] **Step 4: Run the test**

Run: `npx vitest run src/engine/__tests__/paidHoliday.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
git add advanced_wage_calculator/src/engine
git commit -m "feat(engine): paid holiday lines

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 9: Built-in presets and shipped files

**Files:**
- Create: `advanced_wage_calculator/presets/holidays/2026.json`
- Create: `advanced_wage_calculator/presets/legacy-calculator.config.json`
- Create: `advanced_wage_calculator/src/engine/presets/official5Plus.ts`
- Create: `advanced_wage_calculator/src/engine/presets/officialUnder5.ts`
- Create: `advanced_wage_calculator/src/engine/presets/index.ts`
- Test: `advanced_wage_calculator/src/engine/__tests__/presets.test.ts`

- [ ] **Step 1: Create presets/holidays/2026.json**

```json
{
  "year": 2026,
  "days": {
    "2026-01-01": "holiday",
    "2026-02-16": "holiday",
    "2026-02-17": "holiday",
    "2026-02-18": "holiday",
    "2026-03-01": "holiday",
    "2026-03-02": "holiday",
    "2026-05-01": "laborday",
    "2026-05-05": "holiday",
    "2026-05-24": "holiday",
    "2026-05-25": "holiday",
    "2026-06-03": "holiday",
    "2026-06-06": "holiday",
    "2026-07-17": "holiday",
    "2026-08-15": "holiday",
    "2026-08-17": "holiday",
    "2026-09-24": "holiday",
    "2026-09-25": "holiday",
    "2026-09-26": "holiday",
    "2026-10-03": "holiday",
    "2026-10-05": "holiday",
    "2026-10-09": "holiday",
    "2026-12-25": "holiday"
  }
}
```

- [ ] **Step 2: Create presets/legacy-calculator.config.json**

```json
{
  "format": "advanced-wage-calculator/config",
  "schemaVersion": 1,
  "exportedAt": "2026-10-12T00:00:00.000Z",
  "config": {
    "id": "legacy-calculator",
    "name": "기존 계산기",
    "description": "wage_calculator 앱의 계산 방식입니다. 기존 앱에서는 야간 수당 비율과 주 근무 일수를 직접 입력했으며 여기서는 흔히 쓰는 1.5배와 5일을 넣었습니다. 야간 근무와 주휴수당은 직원 시급이 아니라 설정된 최저시급으로 계산하고, 연장·휴일 가산과 공휴일 유급은 없습니다.",
    "builtin": false,
    "schemaVersion": 1,
    "minimumWage": 10320,
    "week": {
      "mode": "weekday",
      "startWeekday": 1,
      "startDayOfMonth": 1,
      "remainder": "separate",
      "monthAttribution": "weekEnd",
      "hourLimitWarning": null
    },
    "calendar": { "weekendWeekdays": [0, 6], "overrides": {}, "customTypes": [] },
    "rules": [
      {
        "id": "legacy-base",
        "name": "기본 시급",
        "builtin": false,
        "category": "BASE",
        "conditions": [],
        "effect": { "mode": "multiplier", "value": 1, "rateBase": "workerWage" }
      },
      {
        "id": "legacy-night",
        "name": "야간 (기존 방식)",
        "builtin": false,
        "description": "22시~06시 근무를 설정된 최저시급의 1.5배로 지급합니다. 기존 앱과 같이 기본 시급을 대체합니다.",
        "category": "NIGHT",
        "conditions": [{ "kind": "timeOfDay", "from": "22:00", "to": "06:00" }],
        "effect": { "mode": "multiplier", "value": 1.5, "rateBase": "minimumWage" }
      },
      {
        "id": "legacy-weekly-rest",
        "name": "주휴수당 (기존 방식)",
        "builtin": false,
        "description": "한 주 실제 근무시간이 15시간 이상이면 근무시간 ÷ 5를 최저시급으로 지급합니다. 개근 여부는 보지 않습니다.",
        "category": "WEEKLY_REST",
        "basis": "actual",
        "minWeeklyHours": 15,
        "requireAttendance": false,
        "requireEmployedThroughRestDay": false,
        "capHours": null,
        "divisor": 5,
        "unitHours": 1,
        "rateBase": "minimumWage",
        "multiplier": 1
      }
    ]
  }
}
```

- [ ] **Step 3: Write the failing presets test**

```ts
import { describe, expect, it } from "vitest";
import { BUILTIN_CONFIGS, OFFICIAL_5PLUS, OFFICIAL_UNDER5, builtinRules, findBuiltinConfig } from "../presets";
import holidays from "../../../presets/holidays/2026.json";

describe("built-in presets", () => {
  it("exposes two non-editable configs with the rule lists from the spec", () => {
    expect(BUILTIN_CONFIGS.map((c) => c.id)).toEqual(["builtin:official-5plus", "builtin:official-under5"]);
    expect(OFFICIAL_5PLUS.builtin).toBe(true);
    expect(OFFICIAL_5PLUS.rules.map((r) => r.category)).toEqual([
      "BASE", "OVERTIME", "OVERTIME", "NIGHT", "HOLIDAY", "HOLIDAY", "HOLIDAY", "HOLIDAY", "WEEKLY_REST", "PAID_HOLIDAY", "PAID_HOLIDAY",
    ]);
    expect(OFFICIAL_UNDER5.rules.map((r) => r.category)).toEqual(["BASE", "WEEKLY_REST", "PAID_HOLIDAY"]);
    expect(OFFICIAL_5PLUS.week.hourLimitWarning).toBe(52);
    expect(OFFICIAL_UNDER5.week.hourLimitWarning).toBeNull();
  });
  it("loads the 2026 holidays into both calendars", () => {
    expect(OFFICIAL_5PLUS.calendar.overrides["2026-05-01"]).toBe("laborday");
    expect(OFFICIAL_UNDER5.calendar.overrides["2026-10-09"]).toBe("holiday");
    expect(Object.keys(holidays.days)).toHaveLength(22);
  });
  it("marks every rule as builtin and dedupes shared rules in builtinRules()", () => {
    for (const c of BUILTIN_CONFIGS) for (const r of c.rules) expect(r.builtin).toBe(true);
    const ids = builtinRules().map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain("builtin:base");
    expect(findBuiltinConfig("builtin:official-under5")?.name).toBe("공식 규정 (5인 미만)");
    expect(findBuiltinConfig("nope")).toBeUndefined();
  });
});
```

- [ ] **Step 4: Run it to verify it fails**

Run: `npx vitest run src/engine/__tests__/presets.test.ts`
Expected: FAIL, cannot find module `../presets`.

- [ ] **Step 5: Write official5Plus.ts**

```ts
import holidays from "../../../presets/holidays/2026.json";
import type { Config, DayType, PaidHolidayRule, Rule, SegmentRule, WeeklyRestRule } from "../types";

export const HOLIDAY_OVERRIDES_2026: Record<string, DayType> = holidays.days as Record<string, DayType>;

export const BASE_RULE: SegmentRule = {
  id: "builtin:base", name: "기본 시급", builtin: true,
  description: "모든 근무시간을 직원 시급의 1배로 지급합니다.",
  category: "BASE", conditions: [], effect: { mode: "multiplier", value: 1, rateBase: "workerWage" },
};

export const OVERTIME_DAILY_RULE: SegmentRule = {
  id: "builtin:overtime-daily", name: "연장 (일 소정근로 초과)", builtin: true,
  description: "그날 계약된 근무시간을 넘긴 시간을 1.5배로 지급합니다 (기간제법 제6조③).",
  category: "OVERTIME", conditions: [{ kind: "beyondContractDaily" }],
  effect: { mode: "multiplier", value: 1.5, rateBase: "workerWage" },
};

export const OVERTIME_WEEKLY_RULE: SegmentRule = {
  id: "builtin:overtime-weekly", name: "연장 (주 소정근로 초과)", builtin: true,
  description: "그 주 계약된 근무시간을 넘긴 시간을 1.5배로 지급합니다.",
  category: "OVERTIME", conditions: [{ kind: "beyondContractWeekly" }],
  effect: { mode: "multiplier", value: 1.5, rateBase: "workerWage" },
};

export const NIGHT_RULE: SegmentRule = {
  id: "builtin:night", name: "야간 (22시~06시)", builtin: true,
  description: "22시부터 06시 사이 근무에 시급의 0.5배를 더합니다. 다른 가산과 중복됩니다 (근로기준법 제56조③).",
  category: "NIGHT", conditions: [{ kind: "timeOfDay", from: "22:00", to: "06:00" }],
  effect: { mode: "addon", value: 0.5, rateBase: "workerWage" },
};

export const HOLIDAY_WITHIN8_RULE: SegmentRule = {
  id: "builtin:holiday-within8", name: "휴일근로 8시간 이내", builtin: true,
  description: "공휴일·주휴일 근무 8시간까지 1.5배. 주 소정근로 15시간 미만은 제외 (근로기준법 제18조③).",
  category: "HOLIDAY",
  conditions: [{ kind: "dayType", in: ["holiday", "restday"] }, { kind: "weeklyContractedHours", op: ">=", hours: 15 }, { kind: "withinHoursDaily", hours: 8 }],
  effect: { mode: "multiplier", value: 1.5, rateBase: "workerWage" },
};

export const HOLIDAY_BEYOND8_RULE: SegmentRule = {
  id: "builtin:holiday-beyond8", name: "휴일근로 8시간 초과", builtin: true,
  description: "공휴일·주휴일 근무 8시간을 넘긴 시간은 2배. 주 소정근로 15시간 미만은 제외.",
  category: "HOLIDAY",
  conditions: [{ kind: "dayType", in: ["holiday", "restday"] }, { kind: "weeklyContractedHours", op: ">=", hours: 15 }, { kind: "beyondHoursDaily", hours: 8 }],
  effect: { mode: "multiplier", value: 2, rateBase: "workerWage" },
};

export const LABORDAY_WITHIN8_RULE: SegmentRule = {
  id: "builtin:laborday-within8", name: "노동절 근로 8시간 이내", builtin: true,
  description: "5월 1일 근무 8시간까지 1.5배. 소정근로시간과 관계없이 적용됩니다.",
  category: "HOLIDAY",
  conditions: [{ kind: "dayType", in: ["laborday"] }, { kind: "withinHoursDaily", hours: 8 }],
  effect: { mode: "multiplier", value: 1.5, rateBase: "workerWage" },
};

export const LABORDAY_BEYOND8_RULE: SegmentRule = {
  id: "builtin:laborday-beyond8", name: "노동절 근로 8시간 초과", builtin: true,
  description: "5월 1일 근무 8시간을 넘긴 시간은 2배.",
  category: "HOLIDAY",
  conditions: [{ kind: "dayType", in: ["laborday"] }, { kind: "beyondHoursDaily", hours: 8 }],
  effect: { mode: "multiplier", value: 2, rateBase: "workerWage" },
};

export const WEEKLY_REST_LEGAL_RULE: WeeklyRestRule = {
  id: "builtin:weekly-rest", name: "주휴수당 (법정)", builtin: true,
  description: "주 소정근로 15시간 이상, 개근, 주휴일까지 재직 시 min(주 소정근로, 40) ÷ 40 × 8시간을 지급합니다.",
  category: "WEEKLY_REST", basis: "contracted", minWeeklyHours: 15, requireAttendance: true,
  requireEmployedThroughRestDay: true, capHours: 40, divisor: 40, unitHours: 8, rateBase: "workerWage", multiplier: 1,
};

export const PAID_PUBLIC_HOLIDAY_RULE: PaidHolidayRule = {
  id: "builtin:paid-public-holiday", name: "공휴일 유급휴일", builtin: true,
  description: "소정근로일에 걸린 공휴일·대체공휴일은 쉬어도 그날 계약시간만큼 지급합니다. 주 15시간 이상만 해당 (근로기준법 제55조②).",
  category: "PAID_HOLIDAY", dayTypes: ["holiday"], requireScheduledDay: true, minWeeklyContractedHours: 15,
  hoursBasis: "contractedThatDay", fixedHours: null, rateBase: "workerWage", multiplier: 1,
};

export const PAID_LABORDAY_RULE: PaidHolidayRule = {
  id: "builtin:paid-laborday", name: "노동절 유급휴일", builtin: true,
  description: "5월 1일이 소정근로일이면 쉬어도 그날 계약시간만큼 지급합니다. 사업장 규모와 소정근로시간에 관계없이 적용됩니다.",
  category: "PAID_HOLIDAY", dayTypes: ["laborday"], requireScheduledDay: true, minWeeklyContractedHours: null,
  hoursBasis: "contractedThatDay", fixedHours: null, rateBase: "workerWage", multiplier: 1,
};

const RULES_5PLUS: Rule[] = [
  BASE_RULE, OVERTIME_DAILY_RULE, OVERTIME_WEEKLY_RULE, NIGHT_RULE,
  HOLIDAY_WITHIN8_RULE, HOLIDAY_BEYOND8_RULE, LABORDAY_WITHIN8_RULE, LABORDAY_BEYOND8_RULE,
  WEEKLY_REST_LEGAL_RULE, PAID_PUBLIC_HOLIDAY_RULE, PAID_LABORDAY_RULE,
];

export const OFFICIAL_5PLUS: Config = {
  id: "builtin:official-5plus",
  name: "공식 규정 (5인 이상)",
  description: "상시근로자 5인 이상 사업장에 적용되는 근로기준법·기간제법 규정. 2026년 최저시급 10,320원.",
  builtin: true,
  schemaVersion: 1,
  minimumWage: 10320,
  week: { mode: "weekday", startWeekday: 1, startDayOfMonth: 1, remainder: "separate", monthAttribution: "weekEnd", hourLimitWarning: 52 },
  calendar: { weekendWeekdays: [0, 6], overrides: { ...HOLIDAY_OVERRIDES_2026 }, customTypes: [] },
  rules: RULES_5PLUS,
};
```

- [ ] **Step 6: Write officialUnder5.ts and index.ts**

`officialUnder5.ts`:

```ts
import type { Config } from "../types";
import { BASE_RULE, HOLIDAY_OVERRIDES_2026, PAID_LABORDAY_RULE, WEEKLY_REST_LEGAL_RULE } from "./official5Plus";

export const OFFICIAL_UNDER5: Config = {
  id: "builtin:official-under5",
  name: "공식 규정 (5인 미만)",
  description: "상시근로자 4인 이하 사업장. 연장·야간·휴일 가산과 공휴일 유급은 적용되지 않고, 주휴수당·노동절 유급·최저임금은 적용됩니다.",
  builtin: true,
  schemaVersion: 1,
  minimumWage: 10320,
  week: { mode: "weekday", startWeekday: 1, startDayOfMonth: 1, remainder: "separate", monthAttribution: "weekEnd", hourLimitWarning: null },
  calendar: { weekendWeekdays: [0, 6], overrides: { ...HOLIDAY_OVERRIDES_2026 }, customTypes: [] },
  rules: [BASE_RULE, WEEKLY_REST_LEGAL_RULE, PAID_LABORDAY_RULE],
};
```

`index.ts`:

```ts
import type { Config, Rule } from "../types";
import { OFFICIAL_5PLUS } from "./official5Plus";
import { OFFICIAL_UNDER5 } from "./officialUnder5";

export * from "./official5Plus";
export { OFFICIAL_UNDER5 } from "./officialUnder5";

export const BUILTIN_CONFIGS: Config[] = [OFFICIAL_5PLUS, OFFICIAL_UNDER5];

export function findBuiltinConfig(id: string): Config | undefined {
  return BUILTIN_CONFIGS.find((c) => c.id === id);
}

export function builtinRules(): Rule[] {
  const seen = new Map<string, Rule>();
  for (const c of BUILTIN_CONFIGS) for (const r of c.rules) if (!seen.has(r.id)) seen.set(r.id, r);
  return [...seen.values()];
}

export function cloneConfig(config: Config): Config {
  return JSON.parse(JSON.stringify(config)) as Config;
}
```

`export *` re-exports every rule constant and `OFFICIAL_5PLUS`; `OFFICIAL_UNDER5` lives in its own file and is re-exported by name.

- [ ] **Step 7: Run the test and typecheck**

Run: `npx vitest run src/engine/__tests__/presets.test.ts && npm run typecheck`
Expected: PASS (3 tests), typecheck clean.

- [ ] **Step 8: Commit**

```bash
git add advanced_wage_calculator/presets advanced_wage_calculator/src/engine
git commit -m "feat(engine): built-in official configs, legacy preset and 2026 holidays

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 10: calculateMonth and the scenario tests

**Files:**
- Create: `advanced_wage_calculator/src/engine/calculate.ts`
- Create: `advanced_wage_calculator/src/engine/index.ts`
- Test: `advanced_wage_calculator/src/engine/__tests__/scenarios.test.ts`

- [ ] **Step 1: Write the failing scenario test**

```ts
import { describe, expect, it } from "vitest";
import { calculateMonth } from "../calculate";
import { OFFICIAL_5PLUS, OFFICIAL_UNDER5, cloneConfig } from "../presets";
import type { Config, Shift, Worker } from "../types";

// October 2026 with Monday weeks and weekEnd attribution owns exactly four weeks: 28 Sep to 25 Oct.
const R = 10320;

function withOverrides(config: Config, overrides: Record<string, string>): Config {
  const c = cloneConfig(config);
  c.calendar.overrides = overrides;
  return c;
}

function worker(over: Partial<Worker>): Worker {
  return { id: "w", name: "W", hourlyWage: R, startDate: null, endDate: null, restWeekday: 0, contract: {}, active: true, ...over };
}

function shift(date: string, start: string, end: string, breaks: { start: string; end: string }[] = [], over: Partial<Shift> = {}): Shift {
  return { id: `${date}-${start}`, workerId: "w", date, start, end, breaks, kind: "work", ...over };
}

function datesOf(weekdays: number[]): string[] {
  const out: string[] = [];
  const d = new Date(2026, 8, 28);
  for (let i = 0; i < 28; i++) {
    const cur = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i);
    if (weekdays.includes(cur.getDay())) {
      out.push(`${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, "0")}-${String(cur.getDate()).padStart(2, "0")}`);
    }
  }
  return out;
}

const mwfWorker = worker({
  contract: {
    1: { start: "10:00", end: "16:00", breakMinutes: 30 },
    3: { start: "10:00", end: "16:00", breakMinutes: 30 },
    5: { start: "10:00", end: "16:00", breakMinutes: 30 },
  },
});
const mwfShifts = datesOf([1, 3, 5]).map((d) => shift(d, "10:00", "16:00", [{ start: "12:30", end: "13:00" }]));
const extraSaturday = shift("2026-10-17", "18:00", "24:00");

describe("Scenario A: cafe part-timer, Mon/Wed/Fri, one extra Saturday night", () => {
  it("under 5 employees: 879,264", () => {
    const r = calculateMonth({ config: withOverrides(OFFICIAL_UNDER5, {}), workers: [mwfWorker], shifts: [...mwfShifts, extraSaturday], year: 2026, month: 10 });
    const w = r.workers[0];
    expect(w.hours.BASE).toBeCloseTo(72, 6);
    expect(w.totals.NIGHT).toBe(0);
    expect(w.totals.WEEKLY_REST).toBeCloseTo(136224, 2);
    expect(w.gross).toBeCloseTo(879264, 2);
  });
  it("5 or more employees: 920,544", () => {
    const r = calculateMonth({ config: withOverrides(OFFICIAL_5PLUS, {}), workers: [mwfWorker], shifts: [...mwfShifts, extraSaturday], year: 2026, month: 10 });
    const w = r.workers[0];
    expect(w.hours.OVERTIME).toBeCloseTo(6, 6);
    expect(w.totals.OVERTIME).toBeCloseTo(92880, 2);
    expect(w.hours.NIGHT).toBeCloseTo(2, 6);
    expect(w.totals.NIGHT).toBeCloseTo(10320, 2);
    expect(w.gross).toBeCloseTo(920544, 2);
  });
});

describe("Scenario B: restaurant part-timer, Tue-Sat evenings", () => {
  const tueSat = worker({
    contract: Object.fromEntries([2, 3, 4, 5, 6].map((d) => [d, { start: "17:00", end: "23:00", breakMinutes: 30 }])),
  });
  const shifts = datesOf([2, 3, 4, 5, 6])
    .filter((d) => d !== "2026-10-08")
    .map((d) => (d === "2026-10-17"
      ? shift(d, "17:00", "01:00", [{ start: "19:00", end: "19:30" }])
      : shift(d, "17:00", "23:00", [{ start: "19:00", end: "19:30" }])));
  it("5+: 1,473,180 with one absence, one late stay and worked 한글날", () => {
    const r = calculateMonth({ config: withOverrides(OFFICIAL_5PLUS, { "2026-10-09": "holiday" }), workers: [tueSat], shifts, year: 2026, month: 10 });
    const w = r.workers[0];
    expect(w.hours.BASE).toBeCloseTo(99, 6);
    expect(w.totals.OVERTIME).toBeCloseTo(30960, 2);
    expect(w.hours.NIGHT).toBeCloseTo(21, 6);
    expect(w.totals.NIGHT).toBeCloseTo(108360, 2);
    expect(w.totals.HOLIDAY).toBeCloseTo(85140, 2);
    expect(w.totals.PAID_HOLIDAY).toBeCloseTo(56760, 2);
    expect(w.totals.WEEKLY_REST).toBeCloseTo(170280, 2);
    expect(w.gross).toBeCloseTo(1473180, 2);
  });
});

describe("Scenario C: weekend-only worker under 15 hours", () => {
  const weekend = worker({
    restWeekday: 1,
    contract: { 0: { start: "12:00", end: "17:30", breakMinutes: 30 }, 6: { start: "12:00", end: "17:30", breakMinutes: 30 } },
  });
  const shifts = datesOf([0, 6]).map((d) => (d === "2026-10-11"
    ? shift(d, "12:00", "23:30", [{ start: "14:30", end: "15:00" }])
    : shift(d, "12:00", "17:30", [{ start: "14:30", end: "15:00" }])));
  it("5+: 513,420; premiums apply but no rest pay or holiday treatment", () => {
    const r = calculateMonth({ config: withOverrides(OFFICIAL_5PLUS, { "2026-10-03": "holiday" }), workers: [weekend], shifts, year: 2026, month: 10 });
    const w = r.workers[0];
    expect(w.hours.BASE).toBeCloseTo(40, 6);
    expect(w.totals.OVERTIME).toBeCloseTo(92880, 2);
    expect(w.totals.NIGHT).toBeCloseTo(7740, 2);
    expect(w.totals.HOLIDAY).toBe(0);
    expect(w.totals.PAID_HOLIDAY).toBe(0);
    expect(w.totals.WEEKLY_REST).toBe(0);
    expect(w.gross).toBeCloseTo(513420, 2);
  });
});

describe("Scenario D: Labor Day, Friday 1 May 2026", () => {
  const fri = { start: "11:00", end: "17:30", breakMinutes: 30 };
  const scheduled = worker({ contract: { 1: fri, 2: fri, 3: fri, 4: fri, 5: fri } });
  const unscheduled = worker({ contract: { 1: fri, 2: fri, 3: fri, 4: fri } });
  const laborDayShift = shift("2026-05-01", "11:00", "17:30", [{ start: "14:00", end: "14:30" }]);
  const sumOn = (config: Config, w: Worker, shifts: Shift[]) =>
    calculateMonth({ config, workers: [w], shifts, year: 2026, month: 5 }).workers[0].lines
      .filter((l) => l.date === "2026-05-01").reduce((n, l) => n + l.amount, 0);

  it.each([
    ["scheduled, rests", scheduled, [], 61920, 61920],
    ["scheduled, works", scheduled, [laborDayShift], 123840, 154800],
    ["not scheduled, rests", unscheduled, [], 0, 0],
    ["not scheduled, called in", unscheduled, [laborDayShift], 61920, 92880],
  ])("%s", (_name, w, shifts, under5, plus5) => {
    expect(sumOn(OFFICIAL_UNDER5, w, shifts)).toBeCloseTo(under5, 2);
    expect(sumOn(OFFICIAL_5PLUS, w, shifts)).toBeCloseTo(plus5, 2);
  });
});

describe("Scenario E: full-time hourly worker, Mon-Fri 09:00-18:00", () => {
  const day = { start: "09:00", end: "18:00", breakMinutes: 60 };
  const full = worker({ contract: { 1: day, 2: day, 3: day, 4: day, 5: day } });
  const shifts = datesOf([1, 2, 3, 4, 5]).map((d) => shift(d, "09:00", "18:00", [{ start: "12:00", end: "13:00" }]));
  it("5+: 1,981,440 for a four-week month", () => {
    const r = calculateMonth({ config: withOverrides(OFFICIAL_5PLUS, {}), workers: [full], shifts, year: 2026, month: 10 });
    const w = r.workers[0];
    expect(w.hours.BASE).toBeCloseTo(160, 6);
    expect(w.totals.WEEKLY_REST).toBeCloseTo(32 * R, 2);
    expect(w.gross).toBeCloseTo(1981440, 2);
    expect(r.totalGross).toBeCloseTo(1981440, 2);
  });
});

describe("warnings and orphans", () => {
  it("flags an uncontracted worker under a contract-reading config, a low wage, and orphan shifts", () => {
    const bare = worker({ hourlyWage: 9000 });
    const r = calculateMonth({
      config: OFFICIAL_5PLUS, workers: [bare],
      shifts: [shift("2026-10-05", "10:00", "12:00"), { ...shift("2026-10-06", "10:00", "12:00"), workerId: "ghost" }],
      year: 2026, month: 10,
    });
    expect(r.workers[0].warnings.some((w) => w.includes("계약"))).toBe(true);
    expect(r.workers[0].warnings.some((w) => w.includes("최저"))).toBe(true);
    const unknown = r.workers.find((w) => w.workerId === "__unknown__");
    expect(unknown?.warnings[0]).toContain("1");
  });
  it("does not flag an uncontracted worker under the legacy-style config", () => {
    const legacyLike = cloneConfig(OFFICIAL_UNDER5);
    legacyLike.rules = [legacyLike.rules[0]];
    const r = calculateMonth({ config: legacyLike, workers: [worker({})], shifts: [shift("2026-10-05", "10:00", "12:00")], year: 2026, month: 10 });
    expect(r.workers[0].warnings).toEqual([]);
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/engine/__tests__/scenarios.test.ts`
Expected: FAIL, cannot find module `../calculate`.

- [ ] **Step 3: Write calculate.ts**

```ts
import { buildWorkerContext } from "./contract";
import { paidHolidayLines } from "./paidHoliday";
import { resolveSegment } from "./resolve";
import { buildSegments, collectSegmentOptions, isSegmentRule } from "./segments";
import {
  UNKNOWN_WORKER_ID,
  type Config, type MonthlyPayResult, type PaidHolidayRule, type PayLine, type Rule, type RuleCategory,
  type SegmentCategory, type SegmentRule, type Shift, type WeeklyRestRule, type Worker, type WorkerPayResult,
} from "./types";
import { computePeriod } from "./week";
import { weeklyRestLines } from "./weeklyRest";

export interface CalculateInput {
  config: Config;
  workers: Worker[];
  shifts: Shift[];
  year: number;
  month: number;
}

const CATEGORIES: RuleCategory[] = ["BASE", "OVERTIME", "NIGHT", "HOLIDAY", "WEEKLY_REST", "PAID_HOLIDAY"];
const SEGMENT_CATEGORIES: SegmentCategory[] = ["BASE", "OVERTIME", "NIGHT", "HOLIDAY"];

export function configReadsContract(config: Config): boolean {
  return config.rules.some((r) => {
    if (isSegmentRule(r)) {
      return r.conditions.some((c) => c.kind === "beyondContractDaily" || c.kind === "beyondContractWeekly" || c.kind === "weeklyContractedHours");
    }
    if (r.category === "WEEKLY_REST") return r.basis === "contracted" || r.requireAttendance;
    return r.requireScheduledDay;
  });
}

function emptyTotals(): Record<RuleCategory, number> {
  return Object.fromEntries(CATEGORIES.map((c) => [c, 0])) as Record<RuleCategory, number>;
}

function emptyHours(): Record<SegmentCategory, number> {
  return Object.fromEntries(SEGMENT_CATEGORIES.map((c) => [c, 0])) as Record<SegmentCategory, number>;
}

export function summarize(workerId: string, lines: PayLine[], warnings: string[]): WorkerPayResult {
  const totals = emptyTotals();
  const hours = emptyHours();
  for (const l of lines) {
    totals[l.category] += l.amount;
    if ((SEGMENT_CATEGORIES as string[]).includes(l.category)) hours[l.category as SegmentCategory] += l.hours;
  }
  const gross = CATEGORIES.reduce((n, c) => n + totals[c], 0);
  return { workerId, lines, totals, hours, gross, warnings };
}

export function calculateMonth(input: CalculateInput): MonthlyPayResult {
  const { config, workers, shifts, year, month } = input;
  const period = computePeriod(config.week, year, month);
  const segmentRules = config.rules.filter(isSegmentRule) as SegmentRule[];
  const restRules = config.rules.filter((r): r is WeeklyRestRule => r.category === "WEEKLY_REST");
  const holidayRules = config.rules.filter((r): r is PaidHolidayRule => r.category === "PAID_HOLIDAY");
  const options = collectSegmentOptions(config.rules as Rule[]);
  const readsContract = configReadsContract(config);

  const results: WorkerPayResult[] = [];
  for (const worker of workers) {
    const ctx = buildWorkerContext(worker);
    const warnings: string[] = [];
    if (worker.hourlyWage < config.minimumWage) warnings.push(`시급 ${worker.hourlyWage}원이 설정된 최저시급 ${config.minimumWage}원보다 낮습니다.`);
    if (ctx.uncontracted && readsContract) warnings.push("계약 근무시간이 없어 계약 기준 규칙(연장·주휴·유급휴일)이 적용되지 않습니다.");

    const lines: PayLine[] = [];
    const segments = buildSegments({ ctx, shifts, period, calendar: config.calendar, options });
    for (const seg of segments) lines.push(...resolveSegment(seg, segmentRules, ctx, config.minimumWage));
    for (const rule of restRules) lines.push(...weeklyRestLines(rule, ctx, period, shifts, config.minimumWage));
    lines.push(...paidHolidayLines(holidayRules, ctx, period, config.calendar, config.minimumWage));

    results.push(summarize(worker.id, lines, warnings));
  }

  const known = new Set(workers.map((w) => w.id));
  const orphans = shifts.filter((s) => !known.has(s.workerId) && s.date >= period.start && s.date <= period.end);
  if (orphans.length > 0) {
    results.push(summarize(UNKNOWN_WORKER_ID, [], [`직원 정보가 없는 근무 기록 ${orphans.length}건이 있습니다.`]));
  }

  return { period, workers: results, totalGross: results.reduce((n, r) => n + r.gross, 0) };
}
```

- [ ] **Step 4: Write engine/index.ts**

```ts
export * from "./types";
export * from "./time";
export * from "./week";
export * from "./dayTypes";
export * from "./contract";
export * from "./segments";
export * from "./resolve";
export * from "./weeklyRest";
export * from "./paidHoliday";
export * from "./calculate";
export * from "./presets";
```

- [ ] **Step 5: Run the scenario tests**

Run: `npx vitest run src/engine/__tests__/scenarios.test.ts`
Expected: PASS (11 tests). If Scenario B's `hours.NIGHT` is off by 1, check that the 2026-10-09 holiday shift's night hour is counted under NIGHT (it is an add-on line) and that the Saturday late-stay shift has breaks outside 22:00–06:00.

- [ ] **Step 6: Run everything**

Run: `npx vitest run && npm run typecheck`
Expected: all test files pass, typecheck clean.

- [ ] **Step 7: Commit**

```bash
git add advanced_wage_calculator/src/engine
git commit -m "feat(engine): calculateMonth with rulebook scenario tests

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 11: Schema, import and export

**Files:**
- Create: `advanced_wage_calculator/src/engine/schema.ts`
- Modify: `advanced_wage_calculator/src/engine/index.ts` (add `export * from "./schema";`)
- Test: `advanced_wage_calculator/src/engine/__tests__/schema.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { parseConfigFile, serializeConfig } from "../schema";
import { OFFICIAL_5PLUS } from "../presets";
import { calculateMonth } from "../calculate";
import type { Shift, Worker } from "../types";

const legacyPath = path.resolve(__dirname, "../../../presets/legacy-calculator.config.json");

describe("schema", () => {
  it("round-trips a built-in config through export and import", () => {
    const text = serializeConfig(OFFICIAL_5PLUS);
    const parsed = JSON.parse(text);
    expect(parsed.format).toBe("advanced-wage-calculator/config");
    const result = parseConfigFile(text);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.config.rules).toEqual(OFFICIAL_5PLUS.rules);
    expect(result.config.builtin).toBe(true); // the caller resets id and builtin on import
  });
  it("lists failing paths for a bad file", () => {
    const text = serializeConfig(OFFICIAL_5PLUS).replace('"kind":"timeOfDay"', '"kind":"timeOfNight"').replace('"kind": "timeOfDay"', '"kind": "timeOfNight"');
    const result = parseConfigFile(text);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.join("\n")).toMatch(/rules\.3\.conditions\.0/);
  });
  it("rejects a file that is not JSON or not the right format", () => {
    expect(parseConfigFile("not json").ok).toBe(false);
    expect(parseConfigFile(JSON.stringify({ format: "other", schemaVersion: 1, config: {} })).ok).toBe(false);
  });
  it("the shipped legacy preset validates and reproduces the old calculator", () => {
    const result = parseConfigFile(readFileSync(legacyPath, "utf8"));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const worker: Worker = { id: "w", name: "W", hourlyWage: 11000, startDate: null, endDate: null, restWeekday: null, contract: {}, active: true };
    const shifts: Shift[] = ["2026-10-05", "2026-10-06", "2026-10-07", "2026-10-08", "2026-10-09"].map((date) => ({
      id: date, workerId: "w", date, start: "14:00", end: "23:00", breaks: [], kind: "work",
    }));
    const r = calculateMonth({ config: result.config, workers: [worker], shifts, year: 2026, month: 10 });
    const w = r.workers[0];
    // old app: 40 day hours x 11,000 + 5 night hours x 10,320 x 1.5 + (45 / 5) rest hours x 10,320
    expect(w.totals.BASE).toBeCloseTo(440000, 2);
    expect(w.totals.NIGHT).toBeCloseTo(77400, 2);
    expect(w.totals.WEEKLY_REST).toBeCloseTo(92880, 2);
    expect(w.gross).toBeCloseTo(610280, 2);
    expect(w.warnings).toEqual([]);
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/engine/__tests__/schema.test.ts`
Expected: FAIL, cannot find module `../schema`.

- [ ] **Step 3: Write schema.ts**

```ts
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

export const CONFIG_FORMAT = "advanced-wage-calculator/config";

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
```

- [ ] **Step 4: Add the export to engine/index.ts**

Append `export * from "./schema";` to `src/engine/index.ts`.

- [ ] **Step 5: Run the tests and typecheck**

Run: `npx vitest run && npm run typecheck`
Expected: all pass, typecheck clean. If the bad-file test's path regex fails, print `result.errors` and adjust the regex to the actual path (zod reports `config.rules.3.conditions.0.kind` when the envelope wraps the config).

- [ ] **Step 6: Commit**

```bash
git add advanced_wage_calculator/src/engine
git commit -m "feat(engine): zod schema with import and export helpers

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

## Plan 1 self-check against the spec

- Section 3 data model: Task 2.
- Section 4.1 periods: Task 3. 4.2 day types: Task 4. 4.3 segments: Task 5. 4.4 resolution: Task 6. 4.5 weekly rest: Task 7. 4.6 paid holidays: Task 8. 4.7 output, rounding (engine exact, no rounding): Task 10. 4.8 presets and files: Task 9.
- Section 3.4 and 7 import validation: Task 11.
- Section 8 tests: Tasks 3 to 11; scenarios A to E in Task 10, legacy equivalence in Task 11.

Plans 2 and 3 cover sections 5, 6 and the rest of 7.
