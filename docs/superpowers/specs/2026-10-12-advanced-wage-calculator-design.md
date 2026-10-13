# Advanced Wage Calculator: Design

Date: 2026-10-12
Status: approved in conversation, pending written review
Location: `advanced_wage_calculator/` (new, standalone application in this repository)

## 1. Goal

Give restaurant and cafe owners a monthly pay calculator whose rules they can see, change, share and reset. The legal rules verified on 2026-09-01 (see the Part-Timer Pay Rulebook artifact and `C:\Users\chlgu\.claude\projects\D--web-project-korean-wage-calculator\memory\korean-part-timer-pay-law-research.md`) ship as two built-in configurations that cannot be edited or deleted. The behavior of the current `wage_calculator` app ships as an importable file. Owners build their own rules on one screen, assemble them into configurations, and export or import configurations as JSON.

Non-goals: deductions and withholding (4대보험, 3.3%), English UI, more than one business per account, Firebase security rule deployment, mobile layout polish, migration of `wage_calculator` data.

## 2. Stack and layout

Vite, React 18, TypeScript (strict), Tailwind 3, shadcn components copied from `wage_calculator/src/component/ui`, TanStack Query 5, Firebase 10 (Auth with Google popup, Realtime Database), react-router-dom 6, date-fns, zod, lucide-react, write-excel-file, Vitest. Korean UI labels. Same green header and left sidebar as `wage_calculator/src/page/CalculatorPageV2.tsx`.

```
advanced_wage_calculator/
  index.html  package.json  vite.config.ts  tsconfig.json
  tailwind.config.js  postcss.config.js  components.json  .gitignore
  presets/
    legacy-calculator.config.json        # importable copy of the current app's behavior
    holidays/2026.json                   # loadable public-holiday list
  src/
    main.tsx  App.tsx  style.css
    engine/                              # pure TypeScript, no React or Firebase imports
      types.ts        week.ts        dayTypes.ts     segments.ts
      resolve.ts      weeklyRest.ts  paidHoliday.ts calculate.ts
      schema.ts       # zod schemas for Config and the export envelope
      presets/official5Plus.ts  presets/officialUnder5.ts  presets/index.ts
      __tests__/
    data/                                # Firebase only
      firebase.ts  config.ts (git-ignored)  config.example.ts  paths.ts
      repo.ts      hooks.ts
    features/
      auth/        LoginPage, AuthRoute
      configs/     ConfigListPage, ConfigEditorPage, RulePicker, WeekDefinitionForm, ImportExport
      rules/       RuleBuilderPage, ConditionEditor, EffectEditor, WeeklyRestForm, PaidHolidayForm, RulePreview
      calendar/    DayTypeCalendar, LoadHolidaysButton
      workers/     WorkersPage, ContractEditor
      schedule/    SchedulePage, MonthGrid, WeekSummary, ShiftDialog
      payroll/     PayrollPage, WorkerBreakdown, exportExcel.ts
    components/ui/                       # shadcn copies
    components/AppShell.tsx              # header + sidebar + outlet
    lib/utils.ts  lib/ids.ts  lib/format.ts
```

The engine is the only module that computes money. Every screen that shows an amount calls it.

## 3. Data model

All dates are `YYYY-MM-DD` strings. All clock times are `HH:mm`. Weekdays are 0 (Sunday) to 6 (Saturday). Ids come from `crypto.randomUUID()`; built-in ids start with `builtin:`.

### 3.1 Config

```ts
interface Config {
  id: string
  name: string
  description?: string
  builtin: boolean                 // true only for the two shipped configs
  schemaVersion: 1
  minimumWage: number              // won per hour; the value "R = configured minimum wage" points at
  week: WeekDefinition
  calendar: DayCalendar
  rules: Rule[]                    // copies, in evaluation order
}

interface WeekDefinition {
  mode: 'weekday' | 'date'
  startWeekday: number             // weekday mode: 0..6, default 1 (Monday)
  startDayOfMonth: number          // date mode: 1..28, default 1
  remainder: 'separate' | 'merge'  // date mode: tail block shorter than 7 days stands alone or joins the previous block
  monthAttribution: 'weekStart' | 'weekEnd' | 'majority'   // weekday mode only; default 'weekEnd'
  hourLimitWarning: number | null  // schedule view flags weeks above this many hours
}

interface DayCalendar {
  weekendWeekdays: number[]        // auto-typed 'weekend'; default [0, 6]
  overrides: Record<string, DayType>   // date -> type, set by hand or loaded from a holiday file
  customTypes: { id: string; label: string; color: string }[]
}

type DayType = 'weekday' | 'weekend' | 'holiday' | 'laborday' | 'restday' | string  // string = custom id
```

The five named day types are fixed. `restday` is derived per worker from the contract and is never stored in `overrides`.

### 3.2 Rules

```ts
type Rule = SegmentRule | WeeklyRestRule | PaidHolidayRule

interface RuleBase { id: string; name: string; builtin: boolean; description?: string }

interface SegmentRule extends RuleBase {
  category: 'BASE' | 'OVERTIME' | 'NIGHT' | 'HOLIDAY'
  conditions: Condition[]          // all must hold
  effect: Effect
}

type Condition =
  | { kind: 'timeOfDay'; from: string; to: string }              // may wrap midnight, e.g. 22:00 to 06:00
  | { kind: 'dayType'; in: DayType[] }
  | { kind: 'weekday'; in: number[] }
  | { kind: 'beyondContractDaily' }                               // minutes after the day's contracted minutes
  | { kind: 'beyondContractWeekly' }                              // minutes after the week's contracted minutes
  | { kind: 'beyondHoursDaily'; hours: number }
  | { kind: 'withinHoursDaily'; hours: number }
  | { kind: 'beyondHoursWeekly'; hours: number }
  | { kind: 'weeklyContractedHours'; op: '>=' | '<'; hours: number }   // worker-level

interface Effect {
  mode: 'multiplier' | 'addon'
  value: number                    // 1.5 means 150% for multiplier, +50% for addon
  rateBase: 'workerWage' | 'minimumWage'
}

interface WeeklyRestRule extends RuleBase {
  category: 'WEEKLY_REST'
  basis: 'contracted' | 'actual'
  minWeeklyHours: number
  requireAttendance: boolean
  requireEmployedThroughRestDay: boolean
  capHours: number | null
  divisor: number
  unitHours: number
  rateBase: 'workerWage' | 'minimumWage'
  multiplier: number
}
// amount per eligible week = min(weekHours, capHours ?? Infinity) / divisor * unitHours * rate * multiplier
// legal:  contracted, 15, true,  true,  40,   40, 8, workerWage,  1   ->  min(h,40)/40*8
// legacy: actual,     15, false, false, null, 5,  1, minimumWage, 1   ->  h/5

interface PaidHolidayRule extends RuleBase {
  category: 'PAID_HOLIDAY'
  dayTypes: DayType[]
  requireScheduledDay: boolean     // the date must be a contracted weekday for the worker
  minWeeklyContractedHours: number | null
  hoursBasis: 'contractedThatDay' | 'fixed'
  fixedHours: number | null
  rateBase: 'workerWage' | 'minimumWage'
  multiplier: number
}
```

The "R = configured minimum wage" toggle is `rateBase` and exists on every rule type.

### 3.3 Workers and shifts

```ts
interface Worker {
  id: string
  name: string
  hourlyWage: number
  startDate: string | null
  endDate: string | null
  restWeekday: number | null       // read as day type 'restday' for this worker
  contract: Record<number, ContractDay | null>   // keys 0..6
  active: boolean
}
interface ContractDay { start: string; end: string; breakMinutes: number }

interface Shift {
  id: string
  workerId: string
  date: string                     // the date the shift starts; a shift crossing midnight belongs to this date
  start: string
  end: string                      // end <= start means the next day
  breaks: { start: string; end: string }[]   // unpaid, clipped to the shift
  kind: 'work' | 'leave'           // leave = attended for weekly rest, zero paid minutes
  note?: string
}
```

Contracted minutes per weekday = `end - start - breakMinutes`. Contracted weekly hours = the sum over the seven weekdays. The rest weekday cannot also carry a contract day. A worker whose contract has no days at all is "uncontracted": `beyondContract*` conditions never match for them, `requireScheduledDay` never holds, and the payroll shows a warning line when the active config has any rule that reads the contract (a `beyondContract*` or `weeklyContractedHours` condition, `requireScheduledDay`, basis `contracted`, or `requireAttendance`).

### 3.4 Export envelope

```json
{ "format": "advanced-wage-calculator/config", "schemaVersion": 1, "exportedAt": "2026-10-12T09:00:00Z", "config": { ... } }
```

Import validates the whole envelope with zod and shows every failing path. A valid file gets a fresh id, `builtin: false`, and a name suffixed with " (2)" when the name already exists. Nothing is written before validation passes.

## 4. Calculation engine

`calculateMonth(input: { config, workers, shifts, year, month }) -> MonthlyPayResult`. The caller passes shifts for the target month and both neighbors; the engine ignores shifts outside the pay period.

### 4.1 Pay period and weeks

Weekday mode: weeks are seven-day spans starting on `startWeekday`, identified by their first date. A week that straddles a month boundary belongs to the month given by `monthAttribution`: the month of its first day, its last day, or the month holding four or more of its days. The pay period is the span of the weeks the month owns, so every date belongs to exactly one week and every week to exactly one month; October 2026 with Monday weeks and `weekEnd` runs from 28 September to 25 October.

Date mode: the pay period runs from `startDayOfMonth` of the month to the day before `startDayOfMonth` of the next month. Blocks are consecutive seven-day spans from the period start. A final block shorter than seven days is its own week when `remainder` is `separate`, or joins the previous block when `merge`. Every block belongs to the period it starts in, so nothing straddles.

### 4.2 Day type for a date and a worker

In order: the override in `calendar.overrides`; else `restday` when the weekday equals the worker's `restWeekday`; else `weekend` when the weekday is in `weekendWeekdays`; else `weekday`. An override beats `restday`, which keeps a public holiday falling on a rest day from being paid twice, and `restday` beats `weekend` because it is the more specific fact about that worker.

### 4.3 Segments

For each worker, sort `work` shifts by date and start. Convert each shift to absolute start and end instants, subtract break intervals, and cut the remaining paid time at every instant a condition could care about:

- each `timeOfDay` window edge on the start date and the following date;
- the instant cumulative paid minutes for the date reach the contracted minutes for that weekday, and each `beyondHoursDaily` or `withinHoursDaily` threshold;
- the instant cumulative paid minutes for the week reach the contracted weekly minutes, and each `beyondHoursWeekly` threshold.

Cumulative minutes count all paid work by that worker earlier on the same date or in the same week, including earlier shifts. Each segment records its date, week id, day type, minutes, and the cumulative daily and weekly minutes before it. Conditions test segments:

| Condition | Holds when |
|---|---|
| timeOfDay | the segment lies inside the window |
| dayType | the segment's day type is in the list |
| weekday | the start date's weekday is in the list |
| beyondContractDaily | daily minutes before the segment >= contracted minutes for that weekday (a non-contracted weekday counts as 0, so every minute is beyond) |
| beyondContractWeekly | weekly minutes before >= contracted weekly minutes |
| beyondHoursDaily N | daily minutes before >= N × 60 |
| withinHoursDaily N | daily minutes before + segment minutes <= N × 60 |
| beyondHoursWeekly N | weekly minutes before >= N × 60 |
| weeklyContractedHours | the worker's contracted weekly hours satisfy the comparison |

### 4.4 Rule resolution per segment

Collect every matching `SegmentRule`. Among those with `effect.mode === 'multiplier'`, the one with the highest won per hour (`value × rate`) wins; ties go to the earlier rule in `config.rules`. If none matches, the floor is 1.0 × worker wage, reported under category BASE with the name "기본". Every matching `addon` rule contributes `value × rate` per hour on top. Segment pay = minutes ÷ 60 × (winning rate + sum of add-on rates). The engine emits one pay line per segment for the winner and one per add-on, each tagged with the rule's id, name and category.

This rule reproduces the law: holiday work beyond eight hours (2.0) beats overtime (1.5) instead of stacking, and night (+0.5) stacks on anything. An owner who wants a stacking bonus makes it an add-on; one who wants a replacing rate makes it a multiplier. The rule builder states this beside the mode switch.

### 4.5 Weekly rest

For each `WeeklyRestRule`, for each week the period owns, for each worker:

- Contracted days in the week = weekdays with a contract day, limited to the worker's `startDate`..`endDate`.
- Week hours = sum of contracted minutes on those days (basis `contracted`) or sum of paid work minutes in the week (basis `actual`), in hours.
- Eligible when week hours >= `minWeeklyHours`, and, when `requireAttendance`, there is at least one contracted day and every contracted day has at least one `work` or `leave` shift, and, when `requireEmployedThroughRestDay`, `endDate` is null or on or after the week's last day. With basis `actual` and `requireAttendance` false, hours alone decide, so uncontracted workers still qualify as they did in the old app.
- Amount = `min(weekHours, capHours ?? Infinity) / divisor * unitHours * rate * multiplier`, reported with the week id and the rest hours as hours.

### 4.6 Paid holidays

For each `PaidHolidayRule`, for each date in the period, for each worker:

- Skip unless the worker's day type for the date is in `dayTypes`.
- Skip when `requireScheduledDay` and the weekday has no contract day or the date is outside employment.
- Skip when `minWeeklyContractedHours` is set and the worker's contracted weekly hours are below it.
- Hours = contracted minutes for that weekday ÷ 60 (`contractedThatDay`) or `fixedHours`. Zero hours produce no line.
- Amount = hours × rate × multiplier. When several rules hit the same date, only the highest amount is kept.

A worker who rests on a paid holiday gets this line alone. One who works gets this line plus the segment lines from section 4.4, which is where the 250% figure comes from.

### 4.7 Output and rounding

```ts
interface MonthlyPayResult {
  period: { start: string; end: string; weeks: { id: string; start: string; end: string }[] }
  workers: WorkerPayResult[]
  totalGross: number
}
interface WorkerPayResult {
  workerId: string
  lines: PayLine[]
  totals: Record<'BASE' | 'OVERTIME' | 'NIGHT' | 'HOLIDAY' | 'WEEKLY_REST' | 'PAID_HOLIDAY', number>
  hours: Record<'BASE' | 'OVERTIME' | 'NIGHT' | 'HOLIDAY', number>   // NIGHT hours overlap the other three
  gross: number
  warnings: string[]               // uncontracted worker, wage below minimum, shift with no matching worker
}
interface PayLine {
  category: Rule['category']; ruleId: string; ruleName: string
  date?: string; weekId?: string
  hours: number; ratePerHour: number; amount: number
}
```

The engine keeps exact floating values. Screens and the Excel export round to the won with round-half-up. Nothing truncates.

### 4.8 Built-in configurations

`builtin:official-5plus` "공식 규정 (5인 이상)". Minimum wage 10,320. Week: weekday mode, Monday, `weekEnd`, limit warning 52. Calendar: weekends [0, 6], overrides from `presets/holidays/2026.json`. Rules, in order:

1. BASE "기본 시급": no conditions, multiplier 1.0, worker wage.
2. OVERTIME "연장 (일 소정근로 초과)": beyondContractDaily, multiplier 1.5, worker wage.
3. OVERTIME "연장 (주 소정근로 초과)": beyondContractWeekly, multiplier 1.5, worker wage.
4. NIGHT "야간 (22시~06시)": timeOfDay 22:00 to 06:00, addon 0.5, worker wage.
5. HOLIDAY "휴일근로 8시간 이내": dayType [holiday, restday], weeklyContractedHours >= 15, withinHoursDaily 8, multiplier 1.5, worker wage.
6. HOLIDAY "휴일근로 8시간 초과": dayType [holiday, restday], weeklyContractedHours >= 15, beyondHoursDaily 8, multiplier 2.0, worker wage.
7. HOLIDAY "노동절 근로 8시간 이내": dayType [laborday], withinHoursDaily 8, multiplier 1.5, worker wage.
8. HOLIDAY "노동절 근로 8시간 초과": dayType [laborday], beyondHoursDaily 8, multiplier 2.0, worker wage.
9. WEEKLY_REST "주휴수당 (법정)": the legal row from section 3.2.
10. PAID_HOLIDAY "공휴일 유급휴일": dayTypes [holiday], requireScheduledDay, min 15, contractedThatDay, worker wage, 1.0.
11. PAID_HOLIDAY "노동절 유급휴일": dayTypes [laborday], requireScheduledDay, min null, contractedThatDay, worker wage, 1.0.

Rules 5 and 6 carry the 15-hour condition because workers under 15 contracted hours are outside 제55조, so for them a public holiday or rest day is an ordinary day. Night and overtime premiums still apply to them.

`builtin:official-under5` "공식 규정 (5인 미만)". Same minimum wage, week (limit warning null) and calendar. Rules: 1, 9 and 11 above.

`presets/legacy-calculator.config.json` "기존 계산기". Minimum wage 10,320. Week: weekday mode, Monday, `weekEnd`, no limit. Calendar: weekends [0, 6], no overrides. Rules: BASE as rule 1; NIGHT "야간 (기존 방식)": timeOfDay 22:00 to 06:00, multiplier 1.5, minimum wage; WEEKLY_REST "주휴수당 (기존 방식)": the legacy row from section 3.2 with divisor 5. The description field notes that the old app let owners type the multiplier and the days, and that 1.5 and 5 are the usual values.

`presets/holidays/2026.json` maps each 2026 public and substitute holiday to `holiday` and 2026-05-01 to `laborday`: 01-01, 02-16, 02-17, 02-18, 03-01, 03-02, 05-05, 05-24, 05-25, 06-03, 06-06, 07-17, 08-15, 08-17, 09-24, 09-25, 09-26, 10-03, 10-05, 10-09, 12-25.

## 5. Screens

`AppShell` renders the green header with the signed-in name and a logout button, and a left sidebar with six entries. Routes live under `/app`; `/` is the Google login page, and `AuthRoute` redirects signed-out users there.

**설정** (`/app/settings`). A list of configurations: built-ins first, then the owner's, each with name, rule count, and an "사용 중" badge on the active one. Actions per row: 사용, 복제, 내보내기, 삭제 (hidden for built-ins), 열기 (built-ins open read-only). Above the list: 가져오기 (file picker, validation errors listed inline) and 새 설정. On first visit with no active config, a dialog asks "상시근로자 5인 이상입니까?" and activates the matching built-in.

**설정 편집** (`/app/settings/:configId`). The main configuration page: name and description, minimum wage, the week definition form (mode, start weekday or start day of month, remainder, month attribution, hour warning), the rule list, and a calendar summary with a link to the full calendar. The rule list shows each rule as a row with category chip, name, a one-line summary of its conditions and effect, and 편집, 제거, and up/down controls for order. "규칙 추가" opens a picker with two tabs, 내 규칙 (library) and 기본 규칙 (every rule from the built-in configs), and copies the chosen rule into the config. "새 규칙 만들기" opens the builder with this config as the save target. Saving writes the whole config.

**규칙 만들기** (`/app/rules/new`, `/app/rules/:ruleId`, and `/app/settings/:configId/rules/:index`). One screen. Top: category tabs BASE, OVERTIME, NIGHT, HOLIDAY, WEEKLY_REST, PAID_HOLIDAY, and the name. Left column, by category:

- Segment categories: a condition list where each row picks a kind and shows its fields, with 조건 추가 and 삭제; then the effect: mode switch (배율 or 가산) with the one-sentence explanation of how each resolves, value, and the rate toggle "계산 시 R을 설정된 최저시급으로 사용".
- WEEKLY_REST: the fields of section 3.2 with the formula rendered live from the current values, and the rate toggle.
- PAID_HOLIDAY: day type checkboxes, scheduled-day switch, minimum weekly hours, hours basis, the rate toggle, and the inline day calendar.

Any `dayType` condition and the PAID_HOLIDAY form open the `DayTypeCalendar` inline: a month navigator where clicking a day cycles or picks its type, a legend of the five types plus custom ones with 유형 추가, and 공휴일 불러오기 which merges the shipped 2026 file or a file the owner picks. Calendar edits belong to the config being edited; when the builder was opened from the library they are kept in a draft and offered to the active config on save.

Right column: the preview. It holds a sample worker (wage, contracted weekly hours, contracted hours that day), a sample shift (date, start, end, break), and a day type. It runs the engine with the base floor plus this rule and lists the resulting pay lines, so the owner sees the money effect before saving. Footer buttons: 내 규칙에 저장, 설정에 추가 (when a target config exists), 둘 다.

**직원** (`/app/workers`). Table of workers with name, wage, contracted weekly hours, start and end dates, and active state. The editor dialog has the fields of section 3.3 and a seven-row contract grid with start, end, break minutes, and a rest-day radio. Wage below the active config's minimum shows a warning.

**근무표** (`/app/schedule`). A month picker, worker filter (all or one), and the month grid. In weekday mode the columns start on `startWeekday`, so each row is one week; in date mode the columns start on Monday and block boundaries are drawn as a thick left border on the first cell of each block. Each cell shows the date, a color stripe for its day type, and the worker chips for that day with start and end. Weeks the period owns get alternating backgrounds and a label such as "1주차 9/28~10/4"; cells outside the period are dimmed. Below the grid the 주차 요약 panel lists each week with its date range and each worker's paid hours, highlighted red when above `hourLimitWarning`. Clicking a cell opens `ShiftDialog`: worker, date, start, end (end before start shows "다음날"), breaks with 휴게 추가 (defaults to 30 minutes at the midpoint), kind, note, and 계약대로 which fills start, end and break from the contract. A toolbar button "계약대로 채우기" creates a shift for every contracted day in the period that has none.

**급여 계산** (`/app/payroll`). Month picker, period label, active config name, and one card per worker with a category table (hours and amount), gross, warnings, and an expandable list of pay lines grouped by rule then by date or week. A footer shows the grand total. 엑셀 내보내기 writes a workbook with a 요약 sheet (one row per worker, one column per category) and a 내역 sheet (one row per pay line).

## 6. Persistence

Realtime Database under the existing `korean-wage-calculator` project:

```
/advanced/{uid}/settings                 { activeConfigId: string }
/advanced/{uid}/configs/{configId}       Config
/advanced/{uid}/rules/{ruleId}           Rule           (the library)
/advanced/{uid}/workers/{workerId}       Worker
/advanced/{uid}/shifts/{YYYY-MM}/{id}    Shift          (bucketed by start date)
```

Built-in configs are never written. `activeConfigId` may name a built-in. `repo.ts` exposes one read and one write function per entity using `get` and `set`; `hooks.ts` wraps them in TanStack Query with one query key per path and invalidation after each mutation. The payroll and schedule pages read three shift buckets: the month and its two neighbors. `src/data/config.ts` is copied from `wage_calculator` and git-ignored; `config.example.ts` is committed with placeholder values.

## 7. Error handling

- Import: zod errors are listed by path and message; the file is rejected whole.
- Engine: never throws on empty or partial data. Missing contract, wage below minimum, or a shift whose worker is gone become `warnings` on the worker result (an orphan shift is reported on a synthetic "알 수 없는 직원" result).
- Shift dialog: rejects an end equal to the start, a break outside the shift, and overlapping shifts for the same worker on the same date.
- Worker editor: rejects a contract day on the rest weekday and an end date before the start date.
- Config editor: rejects a config with no rules, a minimum wage of 0, or a week definition outside its ranges.
- Firebase failures surface as toasts and leave the form state intact.
- Built-in configs and rules cannot be saved; the editor opens them read-only with a 복제하여 편집 button.

## 8. Testing

Vitest over `src/engine`:

- The five rulebook scenarios as fixtures. Period October 2026 with the official week definition yields exactly four weeks, 28 September to 25 October. Expected grosses: A 879,264 (under-5), A′ 920,544 (5+), B 1,473,180, C 513,420, D per its four cases, E 1,981,440 for the four-week month.
- Week definitions: weekday mode with each attribution, date mode with `separate` and `merge`, a start day other than 1.
- Segments: a shift crossing midnight, a break inside the night window, two shifts on one date, cumulative weekly thresholds across dates.
- Resolution: multiplier tie-break order, add-on stacking, floor when no rule matches, minimum-wage rate base.
- Legacy preset: a sample worker's pay equals what `wage_calculator` computes for the same hours.
- Schema: a valid export round-trips; a file with a bad condition kind lists the failing path.

UI is verified by running the app against Firebase, not by automated tests.

## 9. Implementation order

1. Scaffold, UI kit, auth, shell.
2. Engine types, week, day types, segments, resolution, weekly rest, paid holidays, calculate, with tests.
3. Built-in presets, legacy preset file, holiday file, schema, import and export.
4. Data layer and hooks.
5. Workers page.
6. Config list and editor with rule picker.
7. Rule builder with calendar and preview.
8. Schedule page with week overlays.
9. Payroll page with Excel export.
