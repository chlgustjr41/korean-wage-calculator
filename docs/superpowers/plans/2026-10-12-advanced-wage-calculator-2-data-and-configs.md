# Advanced Wage Calculator, Plan 2 of 3: Data Layer, Auth, Shell, Workers, Configurations

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the scaffold from Plan 1 into a running app: Google sign-in against the existing Firebase project, typed Realtime Database access with TanStack Query, the shell with sidebar, the workers page, and the configuration list and editor with rule picking, import and export.

**Architecture:** `src/data/` is the only module that touches Firebase; it normalizes what the database returns (Firebase drops empty arrays and null fields) and exposes React Query hooks. Pages under `src/features/` read through hooks and call the engine for anything that computes money. Built-in configs come from `src/engine/presets` and are never written.

**Tech Stack:** Firebase 10 (Auth, Realtime Database), TanStack Query 5, react-router-dom 6, shadcn components copied from `wage_calculator`, sonner toasts, Vitest for `normalize` and `describeRule`.

Prerequisite: Plan 1 complete, all engine tests green. Branch `feature/advanced-wage-calculator`. Commands run from `advanced_wage_calculator/`.

---

## File map for this plan

| File | Responsibility |
|---|---|
| `src/components/ui/*.tsx` | shadcn copies (button, input, label, card, dialog, select, switch, checkbox, tabs, separator, badge, table, radio-group, dropdown-menu, popover, tooltip, textarea). |
| `src/data/firebase.ts`, `config.example.ts`, `config.ts` (ignored) | App, auth, database handles; Google sign-in. |
| `src/data/paths.ts` | Database path builders. |
| `src/data/normalize.ts` | Fill fields Firebase drops. |
| `src/data/repo.ts` | Read and write per entity. |
| `src/data/hooks.ts` | React Query hooks, `useAuthUser`, `useActiveConfig`. |
| `src/lib/ids.ts`, `src/lib/format.ts`, `src/lib/download.ts` | uuid, won/hour formatting, file download. |
| `src/lib/describeRule.ts` | One-line Korean summary of a rule. |
| `src/features/auth/LoginPage.tsx`, `AuthRoute.tsx` | Sign-in page and guard. |
| `src/components/AppShell.tsx`, `src/App.tsx` | Header, sidebar, routes. |
| `src/features/workers/WorkersPage.tsx`, `WorkerDialog.tsx` | Worker list and editor with contract grid. |
| `src/features/configs/ConfigListPage.tsx`, `OnboardingDialog.tsx`, `ImportExport.ts` | Config list, first-run question, import/export. |
| `src/features/configs/ConfigEditorPage.tsx`, `WeekDefinitionForm.tsx`, `RuleList.tsx`, `RulePicker.tsx` | Main configuration page. |
| `src/features/placeholders.tsx` | Stubs for Plan 3 routes. |

---

### Task 1: Copy the UI kit

**Files:**
- Create: `advanced_wage_calculator/src/components/ui/{button,input,label,card,dialog,select,switch,checkbox,tabs,separator,badge,table,radio-group,dropdown-menu,popover,tooltip,textarea}.tsx`

- [ ] **Step 1: Copy and rewrite the import path**

From the repository root, in Git Bash:

```bash
mkdir -p advanced_wage_calculator/src/components/ui
for f in button input label card dialog select switch checkbox tabs separator badge table radio-group dropdown-menu popover tooltip textarea; do
  sed 's#from "src/lib/utils"#from "@/lib/utils"#' "wage_calculator/src/component/ui/$f.tsx" > "advanced_wage_calculator/src/components/ui/$f.tsx"
done
grep -l 'src/lib/utils' advanced_wage_calculator/src/components/ui/*.tsx || echo "imports rewritten"
```

Expected: prints `imports rewritten`.

- [ ] **Step 2: Typecheck**

Run: `npm run typecheck`
Expected: clean. If a component imports a Radix package that is not in `package.json`, add it with `npm install <pkg>` (the list in Plan 1 Task 1 covers all seventeen files).

- [ ] **Step 3: Commit**

```bash
git add advanced_wage_calculator/src/components/ui
git commit -m "feat(advanced): copy shadcn UI kit

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 2: Firebase handles, paths, small libs

**Files:**
- Create: `advanced_wage_calculator/src/data/firebase.ts`
- Create: `advanced_wage_calculator/src/data/config.example.ts`
- Create: `advanced_wage_calculator/src/data/config.ts` (copied, git-ignored)
- Create: `advanced_wage_calculator/src/data/paths.ts`
- Create: `advanced_wage_calculator/src/lib/ids.ts`
- Create: `advanced_wage_calculator/src/lib/format.ts`
- Create: `advanced_wage_calculator/src/lib/download.ts`

- [ ] **Step 1: Write config.example.ts and copy the real config**

`config.example.ts`:

```ts
// Copy this file to config.ts and fill in the values from the Firebase console.
export const firebaseConfig = {
  apiKey: "",
  authDomain: "korean-wage-calculator.firebaseapp.com",
  databaseURL: "https://korean-wage-calculator-default-rtdb.firebaseio.com",
  projectId: "korean-wage-calculator",
  storageBucket: "korean-wage-calculator.firebasestorage.app",
  messagingSenderId: "",
  appId: "",
  measurementId: "",
};
```

Run from the repository root: `cp wage_calculator/src/database/config/config.ts advanced_wage_calculator/src/data/config.ts`
Then: `git -C advanced_wage_calculator status --short src/data/config.ts`
Expected: no output (the file is ignored by `advanced_wage_calculator/.gitignore`).

- [ ] **Step 2: Write firebase.ts**

```ts
import { initializeApp } from "firebase/app";
import { GoogleAuthProvider, getAuth, signInWithPopup, signOut } from "firebase/auth";
import { getDatabase } from "firebase/database";
import { firebaseConfig } from "./config";

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getDatabase(app);

const googleProvider = new GoogleAuthProvider();

export function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export function logout() {
  return signOut(auth);
}
```

- [ ] **Step 3: Write paths.ts**

```ts
export const paths = {
  settings: (uid: string) => `advanced/${uid}/settings`,
  configs: (uid: string) => `advanced/${uid}/configs`,
  config: (uid: string, id: string) => `advanced/${uid}/configs/${id}`,
  rules: (uid: string) => `advanced/${uid}/rules`,
  rule: (uid: string, id: string) => `advanced/${uid}/rules/${id}`,
  workers: (uid: string) => `advanced/${uid}/workers`,
  worker: (uid: string, id: string) => `advanced/${uid}/workers/${id}`,
  shiftsMonth: (uid: string, ym: string) => `advanced/${uid}/shifts/${ym}`,
  shift: (uid: string, ym: string, id: string) => `advanced/${uid}/shifts/${ym}/${id}`,
};

/** "2026-10-07" -> "2026-10" */
export function monthKeyOf(date: string): string {
  return date.slice(0, 7);
}
```

- [ ] **Step 4: Write ids.ts, format.ts, download.ts**

`ids.ts`:

```ts
export function newId(): string {
  return crypto.randomUUID();
}
```

`format.ts`:

```ts
export function won(amount: number): string {
  return `${Math.round(amount).toLocaleString("ko-KR")}원`;
}

export function hours(h: number): string {
  const rounded = Math.round(h * 100) / 100;
  return `${rounded.toLocaleString("ko-KR")}시간`;
}

export const WEEKDAY_LABELS = ["일", "월", "화", "수", "목", "금", "토"];

export function monthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

export function neighborMonths(year: number, month: number): string[] {
  const prev = month === 1 ? [year - 1, 12] : [year, month - 1];
  const next = month === 12 ? [year + 1, 1] : [year, month + 1];
  return [monthKey(prev[0], prev[1]), monthKey(year, month), monthKey(next[0], next[1])];
}
```

`download.ts`:

```ts
export function downloadText(filename: string, text: string) {
  const blob = new Blob([text], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
```

- [ ] **Step 5: Typecheck and commit**

Run: `npm run typecheck`
Expected: clean.

```bash
git add advanced_wage_calculator/src/data/firebase.ts advanced_wage_calculator/src/data/config.example.ts advanced_wage_calculator/src/data/paths.ts advanced_wage_calculator/src/lib
git commit -m "feat(advanced): Firebase handles, paths and small helpers

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 3: Normalization of database reads

**Files:**
- Create: `advanced_wage_calculator/src/data/normalize.ts`
- Test: `advanced_wage_calculator/src/data/__tests__/normalize.test.ts`

Firebase Realtime Database drops empty arrays, empty objects and `null` fields on write, and turns integer-keyed objects into arrays when more than half the keys are present. Everything read back goes through these functions.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { normalizeConfig, normalizeRule, normalizeShift, normalizeWorker } from "../normalize";

describe("normalize", () => {
  it("fills dropped arrays and nulls on a config", () => {
    const c = normalizeConfig({
      id: "c", name: "n", builtin: false, schemaVersion: 1, minimumWage: 10320,
      week: { mode: "weekday", startWeekday: 1, startDayOfMonth: 1, remainder: "separate", monthAttribution: "weekEnd" },
      calendar: { weekendWeekdays: [0, 6] },
      rules: [
        { id: "b", name: "b", builtin: false, category: "BASE", effect: { mode: "multiplier", value: 1, rateBase: "workerWage" } },
        { id: "w", name: "w", builtin: false, category: "WEEKLY_REST", basis: "actual", minWeeklyHours: 15, requireAttendance: false, requireEmployedThroughRestDay: false, divisor: 5, unitHours: 1, rateBase: "minimumWage", multiplier: 1 },
        { id: "p", name: "p", builtin: false, category: "PAID_HOLIDAY", dayTypes: ["laborday"], requireScheduledDay: true, hoursBasis: "contractedThatDay", rateBase: "workerWage", multiplier: 1 },
      ],
    });
    expect(c.week.hourLimitWarning).toBeNull();
    expect(c.calendar.overrides).toEqual({});
    expect(c.calendar.customTypes).toEqual([]);
    expect(c.rules[0]).toMatchObject({ conditions: [] });
    expect(c.rules[1]).toMatchObject({ capHours: null });
    expect(c.rules[2]).toMatchObject({ minWeeklyContractedHours: null, fixedHours: null });
  });
  it("fills a condition's dropped list", () => {
    const r = normalizeRule({ id: "x", name: "x", builtin: false, category: "HOLIDAY", conditions: [{ kind: "dayType" }], effect: { mode: "multiplier", value: 1.5, rateBase: "workerWage" } });
    expect(r).toMatchObject({ conditions: [{ kind: "dayType", in: [] }] });
  });
  it("turns an array-shaped contract back into an object and restores nulls", () => {
    const w = normalizeWorker({ id: "w", name: "A", hourlyWage: 10320, contract: [null, { start: "10:00", end: "16:00", breakMinutes: 30 }], active: true });
    expect(w.contract).toEqual({ 1: { start: "10:00", end: "16:00", breakMinutes: 30 } });
    expect(w.startDate).toBeNull();
    expect(w.endDate).toBeNull();
    expect(w.restWeekday).toBeNull();
  });
  it("fills shift defaults", () => {
    const s = normalizeShift({ id: "s", workerId: "w", date: "2026-10-07", start: "10:00", end: "16:00" });
    expect(s.breaks).toEqual([]);
    expect(s.kind).toBe("work");
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/data/__tests__/normalize.test.ts`
Expected: FAIL, cannot find module `../normalize`.

- [ ] **Step 3: Write normalize.ts**

```ts
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Config, ContractDay, Rule, Shift, Worker } from "@/engine";

export function normalizeRule(raw: any): Rule {
  switch (raw.category) {
    case "WEEKLY_REST":
      return { ...raw, capHours: raw.capHours ?? null };
    case "PAID_HOLIDAY":
      return {
        ...raw,
        dayTypes: raw.dayTypes ?? [],
        minWeeklyContractedHours: raw.minWeeklyContractedHours ?? null,
        fixedHours: raw.fixedHours ?? null,
      };
    default:
      return {
        ...raw,
        conditions: (raw.conditions ?? []).map((c: any) =>
          c.kind === "dayType" || c.kind === "weekday" ? { ...c, in: c.in ?? [] } : c
        ),
      };
  }
}

export function normalizeConfig(raw: any): Config {
  return {
    ...raw,
    builtin: raw.builtin ?? false,
    schemaVersion: 1,
    week: { ...raw.week, hourLimitWarning: raw.week?.hourLimitWarning ?? null },
    calendar: {
      weekendWeekdays: raw.calendar?.weekendWeekdays ?? [],
      overrides: raw.calendar?.overrides ?? {},
      customTypes: raw.calendar?.customTypes ?? [],
    },
    rules: (raw.rules ?? []).map(normalizeRule),
  };
}

export function normalizeWorker(raw: any): Worker {
  const contract: Record<number, ContractDay | null> = {};
  const source = raw.contract ?? {};
  for (const key of Object.keys(source)) {
    const day = source[key];
    if (day) contract[Number(key)] = day;
  }
  return {
    ...raw,
    startDate: raw.startDate ?? null,
    endDate: raw.endDate ?? null,
    restWeekday: raw.restWeekday ?? null,
    contract,
    active: raw.active ?? true,
  };
}

export function normalizeShift(raw: any): Shift {
  return { ...raw, breaks: raw.breaks ?? [], kind: raw.kind ?? "work" };
}

/** Firebase rejects `undefined`; a JSON round trip removes it. */
export function clean<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}
```

- [ ] **Step 4: Run the test**

Run: `npx vitest run src/data/__tests__/normalize.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add advanced_wage_calculator/src/data
git commit -m "feat(data): normalize Firebase reads

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 4: Repository and hooks

**Files:**
- Create: `advanced_wage_calculator/src/data/repo.ts`
- Create: `advanced_wage_calculator/src/data/hooks.ts`

- [ ] **Step 1: Write repo.ts**

```ts
import { get, ref, remove, set } from "firebase/database";
import type { Config, Rule, Shift, Worker } from "@/engine";
import { db } from "./firebase";
import { clean, normalizeConfig, normalizeRule, normalizeShift, normalizeWorker } from "./normalize";
import { monthKeyOf, paths } from "./paths";

export interface Settings {
  activeConfigId: string | null;
}

async function readMap<T>(path: string, normalize: (raw: unknown) => T): Promise<T[]> {
  const snap = await get(ref(db, path));
  if (!snap.exists()) return [];
  const val = snap.val() as Record<string, unknown>;
  return Object.values(val).filter(Boolean).map(normalize);
}

export async function readSettings(uid: string): Promise<Settings> {
  const snap = await get(ref(db, paths.settings(uid)));
  return snap.exists() ? { activeConfigId: snap.val().activeConfigId ?? null } : { activeConfigId: null };
}

export async function writeSettings(uid: string, settings: Settings): Promise<void> {
  await set(ref(db, paths.settings(uid)), clean(settings));
}

export const listConfigs = (uid: string) => readMap(paths.configs(uid), normalizeConfig);
export const writeConfig = (uid: string, config: Config) => set(ref(db, paths.config(uid, config.id)), clean(config));
export const deleteConfig = (uid: string, id: string) => remove(ref(db, paths.config(uid, id)));

export const listRules = (uid: string) => readMap(paths.rules(uid), normalizeRule);
export const writeRule = (uid: string, rule: Rule) => set(ref(db, paths.rule(uid, rule.id)), clean(rule));
export const deleteRule = (uid: string, id: string) => remove(ref(db, paths.rule(uid, id)));

export const listWorkers = (uid: string) => readMap(paths.workers(uid), normalizeWorker);
export const writeWorker = (uid: string, worker: Worker) => set(ref(db, paths.worker(uid, worker.id)), clean(worker));
export const deleteWorker = (uid: string, id: string) => remove(ref(db, paths.worker(uid, id)));

export async function listShifts(uid: string, months: string[]): Promise<Shift[]> {
  const perMonth = await Promise.all(months.map((ym) => readMap(paths.shiftsMonth(uid, ym), normalizeShift)));
  return perMonth.flat();
}
export const writeShift = (uid: string, shift: Shift) =>
  set(ref(db, paths.shift(uid, monthKeyOf(shift.date), shift.id)), clean(shift));
export const deleteShift = (uid: string, shift: Pick<Shift, "id" | "date">) =>
  remove(ref(db, paths.shift(uid, monthKeyOf(shift.date), shift.id)));
```

- [ ] **Step 2: Write hooks.ts**

```ts
import { useEffect, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BUILTIN_CONFIGS, findBuiltinConfig, type Config, type Rule, type Shift, type Worker } from "@/engine";
import { auth } from "./firebase";
import * as repo from "./repo";

export function useAuthUser() {
  const [state, setState] = useState<{ user: User | null; loading: boolean }>({ user: auth.currentUser, loading: true });
  useEffect(() => onAuthStateChanged(auth, (user) => setState({ user, loading: false })), []);
  return state;
}

export function useUid(): string {
  const { user } = useAuthUser();
  return user?.uid ?? "";
}

export const qk = {
  settings: (uid: string) => ["settings", uid] as const,
  configs: (uid: string) => ["configs", uid] as const,
  rules: (uid: string) => ["rules", uid] as const,
  workers: (uid: string) => ["workers", uid] as const,
  shifts: (uid: string, months: string[]) => ["shifts", uid, months.join(",")] as const,
};

export function useSettings() {
  const uid = useUid();
  return useQuery({ queryKey: qk.settings(uid), queryFn: () => repo.readSettings(uid), enabled: !!uid });
}

export function useUpdateSettings() {
  const uid = useUid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (settings: repo.Settings) => repo.writeSettings(uid, settings),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.settings(uid) }),
  });
}

export function useUserConfigs() {
  const uid = useUid();
  return useQuery({ queryKey: qk.configs(uid), queryFn: () => repo.listConfigs(uid), enabled: !!uid });
}

/** Built-ins first, then the user's configs by name. */
export function useAllConfigs(): { configs: Config[]; isLoading: boolean } {
  const { data, isLoading } = useUserConfigs();
  const user = [...(data ?? [])].sort((a, b) => a.name.localeCompare(b.name, "ko"));
  return { configs: [...BUILTIN_CONFIGS, ...user], isLoading };
}

export function useConfigById(id: string | undefined): { config: Config | undefined; isLoading: boolean } {
  const { configs, isLoading } = useAllConfigs();
  if (!id) return { config: undefined, isLoading };
  return { config: findBuiltinConfig(id) ?? configs.find((c) => c.id === id), isLoading };
}

export function useActiveConfig(): { config: Config | undefined; isLoading: boolean; activeConfigId: string | null } {
  const settings = useSettings();
  const activeConfigId = settings.data?.activeConfigId ?? null;
  const { config, isLoading } = useConfigById(activeConfigId ?? undefined);
  return { config, isLoading: settings.isLoading || isLoading, activeConfigId };
}

export function useSaveConfig() {
  const uid = useUid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (config: Config) => repo.writeConfig(uid, config),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.configs(uid) }),
  });
}

export function useDeleteConfig() {
  const uid = useUid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => repo.deleteConfig(uid, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.configs(uid) }),
  });
}

export function useRules() {
  const uid = useUid();
  return useQuery({ queryKey: qk.rules(uid), queryFn: () => repo.listRules(uid), enabled: !!uid });
}

export function useSaveRule() {
  const uid = useUid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (rule: Rule) => repo.writeRule(uid, rule),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.rules(uid) }),
  });
}

export function useDeleteRule() {
  const uid = useUid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => repo.deleteRule(uid, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.rules(uid) }),
  });
}

export function useWorkers() {
  const uid = useUid();
  return useQuery({ queryKey: qk.workers(uid), queryFn: () => repo.listWorkers(uid), enabled: !!uid });
}

export function useSaveWorker() {
  const uid = useUid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (worker: Worker) => repo.writeWorker(uid, worker),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.workers(uid) }),
  });
}

export function useDeleteWorker() {
  const uid = useUid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => repo.deleteWorker(uid, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.workers(uid) }),
  });
}

export function useShifts(months: string[]) {
  const uid = useUid();
  return useQuery({ queryKey: qk.shifts(uid, months), queryFn: () => repo.listShifts(uid, months), enabled: !!uid && months.length > 0 });
}

export function useSaveShift() {
  const uid = useUid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (shift: Shift) => repo.writeShift(uid, shift),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["shifts", uid] }),
  });
}

export function useDeleteShift() {
  const uid = useUid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (shift: Pick<Shift, "id" | "date">) => repo.deleteShift(uid, shift),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["shifts", uid] }),
  });
}
```

- [ ] **Step 3: Typecheck and commit**

Run: `npm run typecheck`
Expected: clean.

```bash
git add advanced_wage_calculator/src/data
git commit -m "feat(data): repository and React Query hooks

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 5: Auth pages, shell and routes

**Files:**
- Create: `advanced_wage_calculator/src/features/auth/LoginPage.tsx`
- Create: `advanced_wage_calculator/src/features/auth/AuthRoute.tsx`
- Create: `advanced_wage_calculator/src/components/AppShell.tsx`
- Create: `advanced_wage_calculator/src/features/placeholders.tsx`
- Modify: `advanced_wage_calculator/src/App.tsx`

- [ ] **Step 1: Write LoginPage.tsx**

```tsx
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { signInWithGoogle } from "@/data/firebase";
import { useAuthUser } from "@/data/hooks";
import { useEffect } from "react";

export default function LoginPage() {
  const { user, loading } = useAuthUser();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && user) navigate("/app/settings", { replace: true });
  }, [loading, user, navigate]);

  const signIn = async () => {
    try {
      await signInWithGoogle();
      navigate("/app/settings", { replace: true });
    } catch (e) {
      toast.error(`로그인에 실패했습니다: ${(e as Error).message}`);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-6 bg-[#dad7cd]">
      <h1 className="text-3xl font-semibold">급여 계산기 (고급)</h1>
      <p className="text-muted-foreground">Google 계정으로 로그인해 설정과 근무표를 저장합니다.</p>
      <Button size="lg" onClick={signIn} disabled={loading}>Google로 로그인</Button>
    </div>
  );
}
```

- [ ] **Step 2: Write AuthRoute.tsx**

```tsx
import { Navigate } from "react-router-dom";
import { useAuthUser } from "@/data/hooks";

export default function AuthRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuthUser();
  if (loading) return null;
  if (!user) return <Navigate to="/" replace />;
  return <>{children}</>;
}
```

- [ ] **Step 3: Write AppShell.tsx**

```tsx
import { NavLink, Outlet } from "react-router-dom";
import { Toaster } from "sonner";
import { Button } from "@/components/ui/button";
import { logout } from "@/data/firebase";
import { useAuthUser } from "@/data/hooks";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/app/settings", label: "설정" },
  { to: "/app/rules/new", label: "규칙 만들기" },
  { to: "/app/workers", label: "직원" },
  { to: "/app/schedule", label: "근무표" },
  { to: "/app/payroll", label: "급여 계산" },
];

export default function AppShell() {
  const { user } = useAuthUser();
  return (
    <div className="flex flex-col min-h-screen bg-[#dad7cd]">
      <header className="sticky top-0 z-50 bg-green-700 text-white shadow-md">
        <div className="flex items-center justify-between px-4 h-14">
          <span className="text-lg font-semibold tracking-tight">급여 계산기 (고급)</span>
          <div className="flex items-center gap-3">
            <span className="text-sm opacity-90">{user?.displayName ?? user?.email}</span>
            <Button variant="ghost" className="text-white hover:text-white hover:bg-green-600" onClick={() => logout().then(() => (window.location.href = "/"))}>
              로그아웃
            </Button>
          </div>
        </div>
      </header>
      <div className="flex flex-1">
        <aside className="w-36 min-w-[9rem] bg-white shadow-sm flex flex-col">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  "px-3 py-4 text-sm leading-tight border-b border-gray-100 border-l-4",
                  isActive ? "bg-green-50 text-green-800 font-semibold border-l-green-700" : "text-gray-600 hover:bg-gray-50 border-l-transparent"
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </aside>
        <div className="w-px bg-gray-200" />
        <main className="flex-1 overflow-auto p-6">
          <Outlet />
        </main>
      </div>
      <Toaster richColors position="top-center" />
    </div>
  );
}
```

- [ ] **Step 4: Write placeholders.tsx**

```tsx
export function RuleBuilderPlaceholder() {
  return <div className="text-muted-foreground">규칙 만들기 화면은 3단계 계획에서 구현됩니다.</div>;
}
export function SchedulePlaceholder() {
  return <div className="text-muted-foreground">근무표 화면은 3단계 계획에서 구현됩니다.</div>;
}
export function PayrollPlaceholder() {
  return <div className="text-muted-foreground">급여 계산 화면은 3단계 계획에서 구현됩니다.</div>;
}
```

- [ ] **Step 5: Replace App.tsx**

```tsx
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import AppShell from "@/components/AppShell";
import AuthRoute from "@/features/auth/AuthRoute";
import LoginPage from "@/features/auth/LoginPage";
import ConfigListPage from "@/features/configs/ConfigListPage";
import ConfigEditorPage from "@/features/configs/ConfigEditorPage";
import WorkersPage from "@/features/workers/WorkersPage";
import { PayrollPlaceholder, RuleBuilderPlaceholder, SchedulePlaceholder } from "@/features/placeholders";

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } });

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LoginPage />} />
          <Route
            path="/app"
            element={
              <AuthRoute>
                <AppShell />
              </AuthRoute>
            }
          >
            <Route index element={<Navigate to="settings" replace />} />
            <Route path="settings" element={<ConfigListPage />} />
            <Route path="settings/:configId" element={<ConfigEditorPage />} />
            <Route path="settings/:configId/rules/:index" element={<RuleBuilderPlaceholder />} />
            <Route path="rules/new" element={<RuleBuilderPlaceholder />} />
            <Route path="rules/:ruleId" element={<RuleBuilderPlaceholder />} />
            <Route path="workers" element={<WorkersPage />} />
            <Route path="schedule" element={<SchedulePlaceholder />} />
            <Route path="payroll" element={<PayrollPlaceholder />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
```

`ConfigListPage`, `ConfigEditorPage` and `WorkersPage` do not exist yet; create them as one-line stubs now so the app compiles, and replace them in Tasks 7 to 9:

```tsx
// src/features/configs/ConfigListPage.tsx (stub)
export default function ConfigListPage() { return <div>설정</div>; }
// src/features/configs/ConfigEditorPage.tsx (stub)
export default function ConfigEditorPage() { return <div>설정 편집</div>; }
// src/features/workers/WorkersPage.tsx (stub)
export default function WorkersPage() { return <div>직원</div>; }
```

- [ ] **Step 6: Run the dev server and sign in**

Run: `npm run dev` and open the printed URL. Click "Google로 로그인", complete the popup, and confirm the shell renders with the sidebar and your name in the header. Then stop the server.
Expected: redirect to `/app/settings` showing "설정".

- [ ] **Step 7: Commit**

```bash
git add advanced_wage_calculator/src
git commit -m "feat(advanced): auth, app shell and routes

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 6: describeRule

**Files:**
- Create: `advanced_wage_calculator/src/lib/describeRule.ts`
- Test: `advanced_wage_calculator/src/lib/__tests__/describeRule.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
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
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/lib/__tests__/describeRule.test.ts`
Expected: FAIL, cannot find module `../describeRule`.

- [ ] **Step 3: Write describeRule.ts**

```ts
import type { Condition, CustomDayType, DayType, RateBase, Rule } from "@/engine";
import { WEEKDAY_LABELS } from "./format";

const FIXED_LABELS: Record<string, string> = {
  weekday: "평일",
  weekend: "주말",
  holiday: "공휴일",
  laborday: "노동절",
  restday: "주휴일",
};

export function dayTypeLabel(type: DayType, customTypes: CustomDayType[]): string {
  return FIXED_LABELS[type] ?? customTypes.find((c) => c.id === type)?.label ?? type;
}

export function rateLabel(base: RateBase): string {
  return base === "minimumWage" ? "최저시급" : "시급";
}

export function describeCondition(c: Condition, customTypes: CustomDayType[]): string {
  switch (c.kind) {
    case "timeOfDay":
      return `${c.from}~${c.to}`;
    case "dayType":
      return c.in.map((t) => dayTypeLabel(t, customTypes)).join("·");
    case "weekday":
      return `${c.in.map((d) => WEEKDAY_LABELS[d]).join("·")}요일`;
    case "beyondContractDaily":
      return "일 소정근로 초과";
    case "beyondContractWeekly":
      return "주 소정근로 초과";
    case "beyondHoursDaily":
      return `하루 ${c.hours}시간 초과`;
    case "withinHoursDaily":
      return `하루 ${c.hours}시간 이내`;
    case "beyondHoursWeekly":
      return `주 ${c.hours}시간 초과`;
    case "weeklyContractedHours":
      return `주 소정근로 ${c.hours}시간 ${c.op === ">=" ? "이상" : "미만"}`;
  }
}

export function describeRule(rule: Rule, customTypes: CustomDayType[] = []): string {
  switch (rule.category) {
    case "WEEKLY_REST": {
      const reqs = [
        `${rule.basis === "contracted" ? "소정근로" : "실근로"} ${rule.minWeeklyHours}시간 이상`,
        rule.requireAttendance ? "개근" : null,
        rule.requireEmployedThroughRestDay ? "주휴일까지 재직" : null,
      ].filter(Boolean).join("·");
      const capped = rule.capHours == null ? "주 시간" : `min(주 시간, ${rule.capHours})`;
      return `${reqs} → ${capped} ÷ ${rule.divisor} × ${rule.unitHours}시간 × ${rateLabel(rule.rateBase)} × ${rule.multiplier}`;
    }
    case "PAID_HOLIDAY": {
      const types = rule.dayTypes.map((t) => dayTypeLabel(t, customTypes)).join("·");
      const when = rule.requireScheduledDay ? `${types}이 소정근로일이면` : types;
      const min = rule.minWeeklyContractedHours != null ? `(주 ${rule.minWeeklyContractedHours}시간 이상)` : "";
      const hours = rule.hoursBasis === "contractedThatDay" ? "그날 계약시간" : `${rule.fixedHours ?? 0}시간`;
      return `${when}${min} ${hours} × ${rateLabel(rule.rateBase)} × ${rule.multiplier}`;
    }
    default: {
      const conds = rule.conditions.length === 0 ? "항상" : rule.conditions.map((c) => describeCondition(c, customTypes)).join(", ");
      const effect = `${rateLabel(rule.effect.rateBase)} × ${rule.effect.value}${rule.effect.mode === "addon" ? " 가산" : ""}`;
      return `${conds} → ${effect}`;
    }
  }
}

export const CATEGORY_LABELS: Record<Rule["category"], string> = {
  BASE: "기본",
  OVERTIME: "연장",
  NIGHT: "야간",
  HOLIDAY: "휴일",
  WEEKLY_REST: "주휴",
  PAID_HOLIDAY: "유급휴일",
};
```

- [ ] **Step 4: Run the test**

Run: `npx vitest run src/lib/__tests__/describeRule.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add advanced_wage_calculator/src/lib
git commit -m "feat(advanced): one-line rule descriptions

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 7: Workers page

**Files:**
- Create: `advanced_wage_calculator/src/features/workers/WorkerDialog.tsx`
- Replace: `advanced_wage_calculator/src/features/workers/WorkersPage.tsx`

- [ ] **Step 1: Write WorkerDialog.tsx**

```tsx
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { ContractDay, Worker } from "@/engine";
import { contractMinutes } from "@/engine";
import { WEEKDAY_LABELS, hours } from "@/lib/format";
import { newId } from "@/lib/ids";

interface Props {
  open: boolean;
  initial: Worker | null;
  minimumWage: number;
  onClose: () => void;
  onSave: (worker: Worker) => void;
}

type Row = { enabled: boolean; start: string; end: string; breakMinutes: string };

const emptyRow = (): Row => ({ enabled: false, start: "10:00", end: "16:00", breakMinutes: "30" });

function toRows(contract: Worker["contract"]): Row[] {
  return [0, 1, 2, 3, 4, 5, 6].map((wd) => {
    const day = contract[wd];
    return day ? { enabled: true, start: day.start, end: day.end, breakMinutes: String(day.breakMinutes) } : emptyRow();
  });
}

export default function WorkerDialog({ open, initial, minimumWage, onClose, onSave }: Props) {
  const [name, setName] = useState("");
  const [wage, setWage] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [restWeekday, setRestWeekday] = useState<string>("none");
  const [rows, setRows] = useState<Row[]>(toRows({}));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(initial?.name ?? "");
    setWage(initial ? String(initial.hourlyWage) : String(minimumWage));
    setStartDate(initial?.startDate ?? "");
    setEndDate(initial?.endDate ?? "");
    setRestWeekday(initial?.restWeekday == null ? "none" : String(initial.restWeekday));
    setRows(toRows(initial?.contract ?? {}));
    setError(null);
  }, [open, initial, minimumWage]);

  const updateRow = (i: number, patch: Partial<Row>) => setRows((r) => r.map((row, j) => (j === i ? { ...row, ...patch } : row)));

  const weeklyMinutes = rows.reduce((n, r) => n + (r.enabled ? contractMinutes({ start: r.start, end: r.end, breakMinutes: Number(r.breakMinutes) || 0 }) : 0), 0);

  const submit = () => {
    const hourlyWage = Number(wage);
    if (!name.trim()) return setError("이름을 입력하세요.");
    if (!(hourlyWage > 0)) return setError("시급은 0보다 커야 합니다.");
    if (startDate && endDate && endDate < startDate) return setError("퇴사일이 입사일보다 앞설 수 없습니다.");
    const rest = restWeekday === "none" ? null : Number(restWeekday);
    if (rest !== null && rows[rest].enabled) return setError(`${WEEKDAY_LABELS[rest]}요일은 주휴일이므로 계약 근무일이 될 수 없습니다.`);
    const contract: Record<number, ContractDay | null> = {};
    for (let wd = 0; wd < 7; wd++) {
      const r = rows[wd];
      if (!r.enabled) continue;
      if (r.start === r.end) return setError(`${WEEKDAY_LABELS[wd]}요일의 시작과 종료 시각이 같습니다.`);
      contract[wd] = { start: r.start, end: r.end, breakMinutes: Number(r.breakMinutes) || 0 };
    }
    onSave({
      id: initial?.id ?? newId(),
      name: name.trim(),
      hourlyWage,
      startDate: startDate || null,
      endDate: endDate || null,
      restWeekday: rest,
      contract,
      active: initial?.active ?? true,
    });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader><DialogTitle>{initial ? "직원 수정" : "직원 추가"}</DialogTitle></DialogHeader>
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-1">
            <Label>이름</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1">
            <Label>시급 (원)</Label>
            <Input type="number" step={10} value={wage} onChange={(e) => setWage(e.target.value)} />
            {Number(wage) > 0 && Number(wage) < minimumWage && (
              <span className="text-xs text-destructive">설정된 최저시급 {minimumWage.toLocaleString()}원보다 낮습니다.</span>
            )}
          </div>
          <div className="flex flex-col gap-1">
            <Label>입사일 (선택)</Label>
            <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1">
            <Label>퇴사일 (선택)</Label>
            <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </div>
        </div>

        <div className="mt-2">
          <Label className="font-semibold">계약 근무시간 (소정근로)</Label>
          <p className="text-xs text-muted-foreground mb-2">주휴수당·연장·유급휴일 판단의 기준입니다. 주 {hours(weeklyMinutes / 60)}</p>
          <div className="grid grid-cols-[2rem_3rem_1fr_1fr_5rem] gap-2 items-center text-sm">
            <span />
            <span />
            <span className="text-muted-foreground">시작</span>
            <span className="text-muted-foreground">종료</span>
            <span className="text-muted-foreground">휴게(분)</span>
            {rows.map((row, wd) => (
              <div key={wd} className="contents">
                <Checkbox checked={row.enabled} onCheckedChange={(v) => updateRow(wd, { enabled: v === true })} />
                <span>{WEEKDAY_LABELS[wd]}</span>
                <Input type="time" step={900} disabled={!row.enabled} value={row.start} onChange={(e) => updateRow(wd, { start: e.target.value })} />
                <Input type="time" step={900} disabled={!row.enabled} value={row.end} onChange={(e) => updateRow(wd, { end: e.target.value })} />
                <Input type="number" min={0} step={5} disabled={!row.enabled} value={row.breakMinutes} onChange={(e) => updateRow(wd, { breakMinutes: e.target.value })} />
              </div>
            ))}
          </div>
        </div>

        <div className="mt-2">
          <Label className="font-semibold">주휴일</Label>
          <RadioGroup className="flex flex-wrap gap-3 mt-1" value={restWeekday} onValueChange={setRestWeekday}>
            <div className="flex items-center gap-1"><RadioGroupItem value="none" id="rest-none" /><Label htmlFor="rest-none">없음</Label></div>
            {WEEKDAY_LABELS.map((label, wd) => (
              <div key={wd} className="flex items-center gap-1">
                <RadioGroupItem value={String(wd)} id={`rest-${wd}`} />
                <Label htmlFor={`rest-${wd}`}>{label}</Label>
              </div>
            ))}
          </RadioGroup>
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>취소</Button>
          <Button onClick={submit}>저장</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
```

- [ ] **Step 2: Replace WorkersPage.tsx**

```tsx
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useActiveConfig, useDeleteWorker, useSaveWorker, useWorkers } from "@/data/hooks";
import { buildWorkerContext, type Worker } from "@/engine";
import { hours, won } from "@/lib/format";
import WorkerDialog from "./WorkerDialog";

export default function WorkersPage() {
  const { data: workers = [], isLoading } = useWorkers();
  const { config } = useActiveConfig();
  const save = useSaveWorker();
  const del = useDeleteWorker();
  const [editing, setEditing] = useState<Worker | null>(null);
  const [open, setOpen] = useState(false);
  const minimumWage = config?.minimumWage ?? 0;

  const onSave = (w: Worker) => {
    save.mutate(w, {
      onSuccess: () => { toast.success("저장했습니다."); setOpen(false); },
      onError: (e) => toast.error(`저장 실패: ${(e as Error).message}`),
    });
  };

  const onDelete = (w: Worker) => {
    if (!window.confirm(`${w.name} 직원을 삭제할까요? 근무 기록은 남지만 급여 계산에서 제외됩니다.`)) return;
    del.mutate(w.id, { onError: (e) => toast.error(`삭제 실패: ${(e as Error).message}`) });
  };

  return (
    <div className="max-w-5xl">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-semibold">직원</h2>
        <Button onClick={() => { setEditing(null); setOpen(true); }}>직원 추가</Button>
      </div>
      {isLoading ? null : (
        <Table className="bg-white rounded-md">
          <TableHeader>
            <TableRow>
              <TableHead>이름</TableHead>
              <TableHead>시급</TableHead>
              <TableHead>주 소정근로</TableHead>
              <TableHead>주휴일</TableHead>
              <TableHead>재직</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {workers.map((w) => {
              const ctx = buildWorkerContext(w);
              return (
                <TableRow key={w.id}>
                  <TableCell className="font-medium">{w.name}</TableCell>
                  <TableCell>
                    {won(w.hourlyWage)}
                    {w.hourlyWage < minimumWage && <Badge variant="destructive" className="ml-2">최저시급 미만</Badge>}
                  </TableCell>
                  <TableCell>{ctx.uncontracted ? <span className="text-muted-foreground">계약 없음</span> : hours(ctx.contractedWeeklyMinutes / 60)}</TableCell>
                  <TableCell>{w.restWeekday == null ? "-" : ["일", "월", "화", "수", "목", "금", "토"][w.restWeekday]}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{w.startDate ?? "-"} ~ {w.endDate ?? ""}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm" onClick={() => { setEditing(w); setOpen(true); }}>수정</Button>
                    <Button variant="ghost" size="sm" className="text-destructive" onClick={() => onDelete(w)}>삭제</Button>
                  </TableCell>
                </TableRow>
              );
            })}
            {workers.length === 0 && (
              <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">직원을 추가하세요.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      )}
      <WorkerDialog open={open} initial={editing} minimumWage={minimumWage} onClose={() => setOpen(false)} onSave={onSave} />
    </div>
  );
}
```

- [ ] **Step 3: Verify in the browser**

Run: `npm run dev`. Sign in, open 직원, add a worker with a Mon/Wed/Fri 10:00–16:00 contract, 30-minute breaks, rest day Sunday. Confirm the row shows 16.5시간. Try setting the rest day to Monday and saving: the dialog must refuse. Reload the page: the worker is still there (read from Firebase). Stop the server.

- [ ] **Step 4: Commit**

```bash
git add advanced_wage_calculator/src/features/workers
git commit -m "feat(advanced): workers page with contract editor

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 8: Configuration list, onboarding, import and export

**Files:**
- Create: `advanced_wage_calculator/src/features/configs/ImportExport.ts`
- Create: `advanced_wage_calculator/src/features/configs/OnboardingDialog.tsx`
- Replace: `advanced_wage_calculator/src/features/configs/ConfigListPage.tsx`

- [ ] **Step 1: Write ImportExport.ts**

```ts
import { parseConfigFile, serializeConfig, type Config } from "@/engine";
import { downloadText } from "@/lib/download";
import { newId } from "@/lib/ids";

export function exportConfig(config: Config) {
  const safeName = config.name.replace(/[\\/:*?"<>|]/g, "_");
  downloadText(`${safeName}.config.json`, serializeConfig(config));
}

export type ImportOutcome = { ok: true; config: Config } | { ok: false; errors: string[] };

/** Validates, then assigns a fresh id, clears builtin, and dedupes the name against existing configs. */
export async function importConfigFile(file: File, existing: Config[]): Promise<ImportOutcome> {
  const text = await file.text();
  const parsed = parseConfigFile(text);
  if (!parsed.ok) return parsed;
  const names = new Set(existing.map((c) => c.name));
  let name = parsed.config.name;
  let n = 2;
  while (names.has(name)) name = `${parsed.config.name} (${n++})`;
  return { ok: true, config: { ...parsed.config, id: newId(), builtin: false, name } };
}
```

- [ ] **Step 2: Write OnboardingDialog.tsx**

```tsx
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { OFFICIAL_5PLUS, OFFICIAL_UNDER5 } from "@/engine";

interface Props {
  open: boolean;
  onChoose: (configId: string) => void;
}

export default function OnboardingDialog({ open, onChoose }: Props) {
  return (
    <Dialog open={open}>
      <DialogContent>
        <DialogHeader><DialogTitle>상시근로자 5인 이상입니까?</DialogTitle></DialogHeader>
        <p className="text-sm text-muted-foreground">
          지난달 매일 일한 사람 수(사장님 제외, 아르바이트 포함)를 영업일수로 나눈 값이 5 이상이면 "5인 이상"입니다.
          5인 이상이면 연장·야간·휴일 가산과 공휴일 유급이 적용됩니다. 나중에 설정에서 바꿀 수 있습니다.
        </p>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onChoose(OFFICIAL_UNDER5.id)}>아니요, 4인 이하</Button>
          <Button onClick={() => onChoose(OFFICIAL_5PLUS.id)}>네, 5인 이상</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
```

- [ ] **Step 3: Replace ConfigListPage.tsx**

```tsx
import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAllConfigs, useDeleteConfig, useSaveConfig, useSettings, useUpdateSettings } from "@/data/hooks";
import { cloneConfig, type Config } from "@/engine";
import { newId } from "@/lib/ids";
import { exportConfig, importConfigFile } from "./ImportExport";
import OnboardingDialog from "./OnboardingDialog";

export default function ConfigListPage() {
  const navigate = useNavigate();
  const { configs, isLoading } = useAllConfigs();
  const settings = useSettings();
  const updateSettings = useUpdateSettings();
  const saveConfig = useSaveConfig();
  const deleteConfig = useDeleteConfig();
  const fileInput = useRef<HTMLInputElement>(null);
  const [importErrors, setImportErrors] = useState<string[]>([]);

  const activeId = settings.data?.activeConfigId ?? null;
  const needsOnboarding = settings.isSuccess && activeId === null;

  const activate = (id: string) =>
    updateSettings.mutate({ activeConfigId: id }, { onError: (e) => toast.error(`변경 실패: ${(e as Error).message}`) });

  const duplicate = (c: Config) => {
    const copy = cloneConfig(c);
    copy.id = newId();
    copy.builtin = false;
    copy.name = `${c.name} (복사)`;
    copy.rules = copy.rules.map((r) => ({ ...r, id: newId(), builtin: false }));
    saveConfig.mutate(copy, {
      onSuccess: () => navigate(`/app/settings/${copy.id}`),
      onError: (e) => toast.error(`복제 실패: ${(e as Error).message}`),
    });
  };

  const remove = (c: Config) => {
    if (!window.confirm(`"${c.name}" 설정을 삭제할까요?`)) return;
    deleteConfig.mutate(c.id, {
      onSuccess: () => { if (activeId === c.id) updateSettings.mutate({ activeConfigId: null }); },
      onError: (e) => toast.error(`삭제 실패: ${(e as Error).message}`),
    });
  };

  const onImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const outcome = await importConfigFile(file, configs);
    if (!outcome.ok) { setImportErrors(outcome.errors); return; }
    setImportErrors([]);
    saveConfig.mutate(outcome.config, {
      onSuccess: () => toast.success(`"${outcome.config.name}" 설정을 가져왔습니다.`),
      onError: (err) => toast.error(`가져오기 실패: ${(err as Error).message}`),
    });
  };

  const createNew = () => {
    const base = cloneConfig(configs[0]);
    base.id = newId();
    base.builtin = false;
    base.name = "새 설정";
    base.description = "";
    base.rules = [];
    saveConfig.mutate(base, { onSuccess: () => navigate(`/app/settings/${base.id}`) });
  };

  return (
    <div className="max-w-4xl">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-semibold">설정</h2>
        <div className="flex gap-2">
          <input ref={fileInput} type="file" accept=".json,application/json" className="hidden" onChange={onImport} />
          <Button variant="outline" onClick={() => fileInput.current?.click()}>가져오기</Button>
          <Button onClick={createNew} disabled={isLoading}>새 설정</Button>
        </div>
      </div>

      {importErrors.length > 0 && (
        <Card className="p-3 mb-4 border-destructive bg-red-50 text-sm">
          <p className="font-semibold text-destructive mb-1">파일을 가져올 수 없습니다.</p>
          <ul className="list-disc pl-5">{importErrors.map((e, i) => <li key={i}>{e}</li>)}</ul>
        </Card>
      )}

      <div className="flex flex-col gap-2">
        {configs.map((c) => (
          <Card key={c.id} className="p-4 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-medium truncate">{c.name}</span>
                {c.builtin && <Badge variant="secondary">기본 제공</Badge>}
                {c.id === activeId && <Badge>사용 중</Badge>}
              </div>
              <p className="text-xs text-muted-foreground truncate">{c.description || `규칙 ${c.rules.length}개`}</p>
            </div>
            <div className="flex gap-1 shrink-0">
              {c.id !== activeId && <Button size="sm" variant="outline" onClick={() => activate(c.id)}>사용</Button>}
              <Button size="sm" variant="ghost" onClick={() => navigate(`/app/settings/${c.id}`)}>열기</Button>
              <Button size="sm" variant="ghost" onClick={() => duplicate(c)}>복제</Button>
              <Button size="sm" variant="ghost" onClick={() => exportConfig(c)}>내보내기</Button>
              {!c.builtin && <Button size="sm" variant="ghost" className="text-destructive" onClick={() => remove(c)}>삭제</Button>}
            </div>
          </Card>
        ))}
      </div>

      <OnboardingDialog open={needsOnboarding} onChoose={activate} />
    </div>
  );
}
```

- [ ] **Step 4: Verify in the browser**

Run: `npm run dev`. On first visit the onboarding dialog appears; pick "네, 5인 이상" and confirm 공식 규정 (5인 이상) shows "사용 중". Click 내보내기 on it and confirm a `.config.json` downloads. Click 가져오기 and pick `advanced_wage_calculator/presets/legacy-calculator.config.json`: "기존 계산기" appears in the list. Import the same file again: the second copy is named "기존 계산기 (2)". Edit a downloaded file to break a `kind` value and import it: the red error card lists the path. Stop the server.

- [ ] **Step 5: Commit**

```bash
git add advanced_wage_calculator/src/features/configs
git commit -m "feat(advanced): configuration list with onboarding, import and export

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 9: Configuration editor

**Files:**
- Create: `advanced_wage_calculator/src/features/configs/WeekDefinitionForm.tsx`
- Create: `advanced_wage_calculator/src/features/configs/RuleList.tsx`
- Create: `advanced_wage_calculator/src/features/configs/RulePicker.tsx`
- Replace: `advanced_wage_calculator/src/features/configs/ConfigEditorPage.tsx`

- [ ] **Step 1: Write WeekDefinitionForm.tsx**

```tsx
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { WeekDefinition } from "@/engine";
import { WEEKDAY_LABELS } from "@/lib/format";

interface Props {
  value: WeekDefinition;
  readOnly: boolean;
  onChange: (next: WeekDefinition) => void;
}

export default function WeekDefinitionForm({ value, readOnly, onChange }: Props) {
  const set = (patch: Partial<WeekDefinition>) => onChange({ ...value, ...patch });
  return (
    <div className="grid grid-cols-2 gap-4">
      <div className="flex flex-col gap-1">
        <Label>주 계산 방식</Label>
        <Select value={value.mode} onValueChange={(v) => set({ mode: v as WeekDefinition["mode"] })} disabled={readOnly}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="weekday">요일 기준 (매주 같은 요일에 시작)</SelectItem>
            <SelectItem value="date">날짜 기준 (매월 같은 날짜부터 7일씩)</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {value.mode === "weekday" ? (
        <>
          <div className="flex flex-col gap-1">
            <Label>주 시작 요일</Label>
            <Select value={String(value.startWeekday)} onValueChange={(v) => set({ startWeekday: Number(v) })} disabled={readOnly}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {WEEKDAY_LABELS.map((l, wd) => <SelectItem key={wd} value={String(wd)}>{l}요일</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1">
            <Label>월에 걸친 주의 귀속</Label>
            <Select value={value.monthAttribution} onValueChange={(v) => set({ monthAttribution: v as WeekDefinition["monthAttribution"] })} disabled={readOnly}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="weekEnd">주의 마지막 날이 속한 달</SelectItem>
                <SelectItem value="weekStart">주의 첫날이 속한 달</SelectItem>
                <SelectItem value="majority">날이 더 많이 속한 달</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </>
      ) : (
        <>
          <div className="flex flex-col gap-1">
            <Label>시작 날짜 (1~28일)</Label>
            <Input type="number" min={1} max={28} value={value.startDayOfMonth} disabled={readOnly}
              onChange={(e) => set({ startDayOfMonth: Math.min(28, Math.max(1, Number(e.target.value) || 1)) })} />
          </div>
          <div className="flex flex-col gap-1">
            <Label>7일이 안 되는 마지막 구간</Label>
            <Select value={value.remainder} onValueChange={(v) => set({ remainder: v as WeekDefinition["remainder"] })} disabled={readOnly}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="separate">따로 한 주로 계산</SelectItem>
                <SelectItem value="merge">앞 주에 합침</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </>
      )}

      <div className="flex flex-col gap-1">
        <Label>주당 근무시간 경고 기준 (시간, 비우면 없음)</Label>
        <Input type="number" min={1} value={value.hourLimitWarning ?? ""} disabled={readOnly}
          onChange={(e) => set({ hourLimitWarning: e.target.value === "" ? null : Number(e.target.value) })} />
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Write RuleList.tsx**

```tsx
import { ArrowDown, ArrowUp, Pencil, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { CustomDayType, Rule } from "@/engine";
import { CATEGORY_LABELS, describeRule } from "@/lib/describeRule";

interface Props {
  rules: Rule[];
  customTypes: CustomDayType[];
  readOnly: boolean;
  onEdit: (index: number) => void;
  onRemove: (index: number) => void;
  onMove: (index: number, delta: -1 | 1) => void;
}

export default function RuleList({ rules, customTypes, readOnly, onEdit, onRemove, onMove }: Props) {
  if (rules.length === 0) return <p className="text-sm text-muted-foreground">규칙이 없습니다. 규칙을 추가하세요.</p>;
  return (
    <ul className="flex flex-col gap-2">
      {rules.map((rule, i) => (
        <li key={rule.id} className="flex items-center gap-3 bg-white rounded-md border p-3">
          <Badge variant="secondary" className="shrink-0">{CATEGORY_LABELS[rule.category]}</Badge>
          <div className="min-w-0 flex-1">
            <div className="font-medium truncate">{rule.name}</div>
            <div className="text-xs text-muted-foreground truncate">{describeRule(rule, customTypes)}</div>
          </div>
          {!readOnly && (
            <div className="flex gap-1 shrink-0">
              <Button size="icon" variant="ghost" disabled={i === 0} onClick={() => onMove(i, -1)} aria-label="위로"><ArrowUp className="h-4 w-4" /></Button>
              <Button size="icon" variant="ghost" disabled={i === rules.length - 1} onClick={() => onMove(i, 1)} aria-label="아래로"><ArrowDown className="h-4 w-4" /></Button>
              <Button size="icon" variant="ghost" onClick={() => onEdit(i)} aria-label="편집"><Pencil className="h-4 w-4" /></Button>
              <Button size="icon" variant="ghost" className="text-destructive" onClick={() => onRemove(i)} aria-label="제거"><Trash2 className="h-4 w-4" /></Button>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
```

- [ ] **Step 3: Write RulePicker.tsx**

```tsx
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useRules } from "@/data/hooks";
import { builtinRules, type CustomDayType, type Rule } from "@/engine";
import { CATEGORY_LABELS, describeRule } from "@/lib/describeRule";

interface Props {
  open: boolean;
  customTypes: CustomDayType[];
  onClose: () => void;
  onPick: (rule: Rule) => void;
}

function RuleRows({ rules, customTypes, onPick }: { rules: Rule[]; customTypes: CustomDayType[]; onPick: (r: Rule) => void }) {
  if (rules.length === 0) return <p className="text-sm text-muted-foreground p-2">규칙이 없습니다.</p>;
  return (
    <ul className="flex flex-col gap-2 max-h-[50vh] overflow-auto">
      {rules.map((r) => (
        <li key={r.id} className="flex items-center gap-3 border rounded-md p-2">
          <Badge variant="secondary">{CATEGORY_LABELS[r.category]}</Badge>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium truncate">{r.name}</div>
            <div className="text-xs text-muted-foreground truncate">{describeRule(r, customTypes)}</div>
          </div>
          <Button size="sm" onClick={() => onPick(r)}>추가</Button>
        </li>
      ))}
    </ul>
  );
}

export default function RulePicker({ open, customTypes, onClose, onPick }: Props) {
  const { data: mine = [] } = useRules();
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader><DialogTitle>규칙 추가</DialogTitle></DialogHeader>
        <Tabs defaultValue="mine">
          <TabsList>
            <TabsTrigger value="mine">내 규칙</TabsTrigger>
            <TabsTrigger value="builtin">기본 규칙</TabsTrigger>
          </TabsList>
          <TabsContent value="mine"><RuleRows rules={mine} customTypes={customTypes} onPick={onPick} /></TabsContent>
          <TabsContent value="builtin"><RuleRows rules={builtinRules()} customTypes={customTypes} onPick={onPick} /></TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
```

- [ ] **Step 4: Replace ConfigEditorPage.tsx**

```tsx
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { useConfigById, useSaveConfig } from "@/data/hooks";
import { cloneConfig, type Config, type Rule } from "@/engine";
import { newId } from "@/lib/ids";
import RuleList from "./RuleList";
import RulePicker from "./RulePicker";
import WeekDefinitionForm from "./WeekDefinitionForm";

export function validateConfig(c: Config): string | null {
  if (!c.name.trim()) return "이름을 입력하세요.";
  if (!(c.minimumWage > 0)) return "최저시급은 0보다 커야 합니다.";
  if (c.rules.length === 0) return "규칙이 최소 하나 필요합니다.";
  if (c.week.startDayOfMonth < 1 || c.week.startDayOfMonth > 28) return "시작 날짜는 1~28 사이여야 합니다.";
  if (c.week.startWeekday < 0 || c.week.startWeekday > 6) return "주 시작 요일이 올바르지 않습니다.";
  return null;
}

export default function ConfigEditorPage() {
  const { configId } = useParams();
  const navigate = useNavigate();
  const { config: stored, isLoading } = useConfigById(configId);
  const save = useSaveConfig();
  const [draft, setDraft] = useState<Config | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => { if (stored) setDraft(cloneConfig(stored)); }, [stored]);

  if (isLoading || !draft) return null;
  if (!stored) return <p className="text-muted-foreground">설정을 찾을 수 없습니다.</p>;
  const readOnly = draft.builtin;

  const patch = (p: Partial<Config>) => setDraft({ ...draft, ...p });

  const persist = (next: Config, after?: () => void) => {
    const problem = validateConfig(next);
    if (problem) { toast.error(problem); return; }
    save.mutate(next, {
      onSuccess: () => { toast.success("저장했습니다."); after?.(); },
      onError: (e) => toast.error(`저장 실패: ${(e as Error).message}`),
    });
  };

  const duplicateForEdit = () => {
    const copy = cloneConfig(draft);
    copy.id = newId();
    copy.builtin = false;
    copy.name = `${draft.name} (복사)`;
    copy.rules = copy.rules.map((r) => ({ ...r, id: newId(), builtin: false }));
    save.mutate(copy, { onSuccess: () => navigate(`/app/settings/${copy.id}`) });
  };

  const addRule = (rule: Rule) => {
    patch({ rules: [...draft.rules, { ...rule, id: newId(), builtin: false }] });
    setPickerOpen(false);
  };

  const moveRule = (i: number, delta: -1 | 1) => {
    const rules = [...draft.rules];
    const [r] = rules.splice(i, 1);
    rules.splice(i + delta, 0, r);
    patch({ rules });
  };

  return (
    <div className="max-w-4xl flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">{readOnly ? "설정 보기" : "설정 편집"}</h2>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => navigate("/app/settings")}>목록</Button>
          {readOnly ? (
            <Button onClick={duplicateForEdit}>복제하여 편집</Button>
          ) : (
            <Button onClick={() => persist(draft)} disabled={save.isPending}>저장</Button>
          )}
        </div>
      </div>

      <Card className="p-4 flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-1">
            <Label>이름</Label>
            <Input value={draft.name} disabled={readOnly} onChange={(e) => patch({ name: e.target.value })} />
          </div>
          <div className="flex flex-col gap-1">
            <Label>설정된 최저시급 (원)</Label>
            <Input type="number" step={10} value={draft.minimumWage} disabled={readOnly} onChange={(e) => patch({ minimumWage: Number(e.target.value) })} />
            <span className="text-xs text-muted-foreground">규칙에서 "R을 설정된 최저시급으로 사용"을 켜면 이 값으로 계산합니다.</span>
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <Label>설명</Label>
          <Textarea value={draft.description ?? ""} disabled={readOnly} onChange={(e) => patch({ description: e.target.value })} />
        </div>
      </Card>

      <Card className="p-4 flex flex-col gap-3">
        <h3 className="font-semibold">주 계산 기준</h3>
        <WeekDefinitionForm value={draft.week} readOnly={readOnly} onChange={(week) => patch({ week })} />
      </Card>

      <Card className="p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">규칙 ({draft.rules.length})</h3>
          {!readOnly && (
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setPickerOpen(true)}>규칙 추가</Button>
              <Button size="sm" onClick={() => persist(draft, () => navigate(`/app/rules/new?config=${draft.id}`))}>새 규칙 만들기</Button>
            </div>
          )}
        </div>
        <Separator />
        <RuleList
          rules={draft.rules}
          customTypes={draft.calendar.customTypes}
          readOnly={readOnly}
          onEdit={(i) => persist(draft, () => navigate(`/app/settings/${draft.id}/rules/${i}`))}
          onRemove={(i) => patch({ rules: draft.rules.filter((_, j) => j !== i) })}
          onMove={moveRule}
        />
        <p className="text-xs text-muted-foreground">
          배율 규칙이 여러 개 겹치면 시간당 금액이 가장 큰 하나만 적용되고, 가산 규칙은 모두 더해집니다. 순서는 금액이 같을 때의 우선순위입니다.
        </p>
      </Card>

      <Card className="p-4 flex flex-col gap-2">
        <h3 className="font-semibold">달력</h3>
        <p className="text-sm text-muted-foreground">
          주말: {draft.calendar.weekendWeekdays.map((d) => ["일", "월", "화", "수", "목", "금", "토"][d]).join(", ") || "없음"} ·
          지정된 날 {Object.keys(draft.calendar.overrides).length}일 · 사용자 유형 {draft.calendar.customTypes.length}개
        </p>
        <p className="text-xs text-muted-foreground">날짜 지정과 공휴일 불러오기는 규칙 만들기 화면의 달력에서 합니다.</p>
      </Card>

      <RulePicker open={pickerOpen} customTypes={draft.calendar.customTypes} onClose={() => setPickerOpen(false)} onPick={addRule} />
    </div>
  );
}
```

- [ ] **Step 5: Verify in the browser**

Run: `npm run dev`. Open 공식 규정 (5인 이상): every field is disabled and 복제하여 편집 is the only action. Click it: the copy opens editable. Change the name, remove the two 노동절 rules, add 야간 (22시~06시) from the 기본 규칙 tab, move it to the top, save, reload: the changes persist. Switch the week mode to 날짜 기준 and confirm the form changes. Save with zero rules: the toast refuses. Stop the server.

- [ ] **Step 6: Typecheck, test and commit**

Run: `npm run typecheck && npx vitest run`
Expected: clean, all tests pass.

```bash
git add advanced_wage_calculator/src/features/configs
git commit -m "feat(advanced): configuration editor with week definition and rule picker

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

## Plan 2 self-check against the spec

- Section 2 stack and layout: Tasks 1, 2, 5.
- Section 5 설정 list, onboarding, import, export: Task 8. 설정 편집 main configuration page: Task 9 (rule order uses up/down buttons rather than drag handles; same outcome, less code). 직원: Task 7.
- Section 6 persistence paths, normalization, three-bucket shift reads: Tasks 3, 4 (`neighborMonths` in `format.ts` feeds `useShifts` in Plan 3).
- Section 7 error handling: import errors listed (Task 8), config validation (Task 9), worker validation (Task 7), toasts on Firebase failure (all).

Plan 3 implements 규칙 만들기, the day-type calendar, 근무표 and 급여 계산.
