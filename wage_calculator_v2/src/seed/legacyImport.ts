// Turns an export of the old calculator into V2 workers and shifts for one month, so both apps can be compared.
// Old data only has weekly totals, so shifts are synthesized: they preserve each week's minutes and the night minutes exactly,
// and every week follows the contract derived from the worker's median week (so no fake absences or fake overtime).
import { z } from "zod";
import legacyPreset from "../../presets/legacy-calculator.config.json";
import { computePeriod, parseConfigFile, toClock, type Config, type ContractDay, type Shift, type Worker } from "../engine";
import { legacyPay, parseHHMM, type LegacyBasicInfo } from "./legacyFormula";

const hhmmOrEmpty = z.string().regex(/^(\d+:\d{1,2})?$/, "HH:MM 형식(또는 빈 문자열)이어야 합니다");

export const legacyExportSchema = z.object({
  basicInfo: z.object({
    holidayAllowanceMinimumWorkTime: z.number().min(0),
    lateNightWorkMultiplier: z.number().min(0),
    minimumWage: z.number().positive(),
    weeklyWorkingDays: z.number().positive(),
  }),
  workersInfo: z.object({
    workers: z.array(
      z.object({
        name: z.string(),
        wage: z.number().min(0),
        weeklyHours: z.array(hhmmOrEmpty),
        dayNightHours: z.array(hhmmOrEmpty).min(2),
        holidayHour: z.array(z.string()).optional(),
      })
    ),
  }),
});

export type LegacyExport = z.infer<typeof legacyExportSchema>;

export const LEGACY_CONFIG_ID = "seed-legacy-config";
export const SEED_PREFIX = "seed-";

/** Weekdays (0 = Sunday) worked in a week, by number of working days. */
const PATTERNS: Record<number, number[]> = {
  1: [6],
  2: [1, 4],
  3: [1, 3, 5],
  4: [1, 2, 4, 5],
  5: [1, 2, 3, 4, 5],
  6: [1, 2, 3, 4, 5, 6],
};

const NORMAL_START = 10 * 60;
const NIGHT_START = 22 * 60;
const NIGHT_WINDOW = 8 * 60;
const NIGHT_CHUNK = 60;
const MAX_DAY = 10 * 60;
/** Order in which extra weekdays are added to a week that needs more than its contract days. */
const EXTRA_DAYS = [1, 2, 3, 4, 5, 6];

const floor5 = (m: number) => Math.floor(m / 5) * 5;
const daysFor = (minutes: number) => Math.min(6, Math.max(1, Math.ceil(minutes / 480)));

/** Splits into n parts, each a multiple of 5 minutes, the remainder going to the last part. */
function splitMinutes(total: number, n: number): number[] {
  const each = floor5(Math.floor(total / n));
  const parts = Array.from({ length: n }, () => each);
  parts[n - 1] += total - each * n;
  return parts;
}

function addDaysISO(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** Date of weekday `wd` (0 = Sunday) inside a week that starts on `startWeekday`. */
function dateInWeek(weekStart: string, startWeekday: number, wd: number): string {
  return addDaysISO(weekStart, (wd - startWeekday + 7) % 7);
}

export function buildLegacyConfig(basicInfo: LegacyBasicInfo): Config {
  const parsed = parseConfigFile(JSON.stringify(legacyPreset));
  if (!parsed.ok) throw new Error(`기존 계산기 설정을 읽을 수 없습니다: ${parsed.errors.join(", ")}`);
  const config = parsed.config;
  config.id = LEGACY_CONFIG_ID;
  config.name = "기존 계산기 (가져온 설정)";
  config.builtin = false;
  config.minimumWage = basicInfo.minimumWage;
  for (const rule of config.rules) {
    if (rule.id === "legacy-night" && "effect" in rule) rule.effect.value = basicInfo.lateNightWorkMultiplier;
    if (rule.id === "legacy-weekly-rest" && rule.category === "WEEKLY_REST") {
      rule.divisor = basicInfo.weeklyWorkingDays;
      rule.minWeeklyHours = basicInfo.holidayAllowanceMinimumWorkTime;
    }
  }
  return config;
}

export interface LegacyImportResult {
  workers: Worker[];
  shifts: Shift[];
  config: Config;
  legacy: { workerId: string; name: string; pay: ReturnType<typeof legacyPay> }[];
  warnings: string[];
}

export function importLegacyExport(json: unknown, opts: { year: number; month: number }): LegacyImportResult {
  const parsed = legacyExportSchema.safeParse(json);
  if (!parsed.success) {
    const detail = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`기존 앱 내보내기 파일 형식이 올바르지 않습니다. ${detail}`);
  }
  const { basicInfo, workersInfo } = parsed.data;
  const config = buildLegacyConfig(basicInfo);
  const period = computePeriod(config.week, opts.year, opts.month);
  const startWeekday = config.week.startWeekday;

  const workers: Worker[] = [];
  const shifts: Shift[] = [];
  const legacy: LegacyImportResult["legacy"] = [];
  const warnings: string[] = [];

  workersInfo.workers.forEach((lw, index) => {
    const workerId = `seed-legacy-${index}`;
    const label = `근로자 #${index}`;
    const weekMinutes = lw.weeklyHours.map(parseHHMM);
    const dayMin = parseHHMM(lw.dayNightHours[0]);
    const nightMin = parseHHMM(lw.dayNightHours[1]);
    const total = weekMinutes.reduce((a, b) => a + b, 0);

    if (Math.abs(dayMin + nightMin - total) > 1) {
      warnings.push(`${label}: 주별 합계(${total}분)와 주간+야간 시간(${dayMin + nightMin}분)이 다릅니다. 주별 시간을 기준으로 가져옵니다.`);
    }

    // Weeks that can actually be placed in the month.
    const usable: { week: number; minutes: number }[] = [];
    weekMinutes.forEach((minutes, week) => {
      if (minutes <= 0) return;
      if (week >= period.weeks.length) {
        warnings.push(`${label}: ${week + 1}주차(${minutes}분)에 해당하는 주가 ${opts.year}년 ${opts.month}월에 없어 건너뜁니다.`);
        return;
      }
      usable.push({ week, minutes });
    });

    // Contract first: the lower median of the worked weeks, on the pattern days for its length.
    const contract: Record<number, ContractDay | null> = {};
    let contractCount = 0;
    if (usable.length > 0) {
      const sorted = usable.map((u) => u.minutes).sort((a, b) => a - b);
      const median = sorted[Math.floor((sorted.length - 1) / 2)];
      contractCount = daysFor(median);
      const parts = splitMinutes(median, contractCount);
      PATTERNS[contractCount].forEach((wd, n) => {
        contract[wd] = { start: "10:00", end: toClock(NORMAL_START + parts[n]), breakMinutes: 0 };
      });
    }

    // Each week follows the contract days; extra weekdays are added only when a day would pass 10 hours.
    const plans = usable.map((u) => {
      const days = [...PATTERNS[contractCount]];
      while (Math.ceil(u.minutes / days.length) > MAX_DAY && days.length < 6) {
        const next = EXTRA_DAYS.find((d) => !days.includes(d));
        if (next === undefined) break;
        days.push(next);
      }
      days.sort((a, b) => a - b);
      const parts = splitMinutes(u.minutes, days.length);
      // A week too short to give every day 5 minutes keeps only the days that got time (the last day always does).
      const used = days.map((wd, k) => ({ wd, len: parts[k] })).filter((d) => d.len > 0);
      return { days: used.map((d) => d.wd), lengths: used.map((d) => d.len) };
    });

    // Night minutes per usable week, placed on that week's last shift (chunks of up to an hour, round-robin).
    const caps = plans.map((p) => Math.min(p.lengths[p.lengths.length - 1], NIGHT_WINDOW));
    const nightByWeek = usable.map(() => 0);
    let remaining = nightMin;
    while (remaining > 0 && usable.length > 0) {
      let progressed = false;
      for (let i = 0; i < usable.length && remaining > 0; i++) {
        const chunk = Math.min(NIGHT_CHUNK, remaining, caps[i] - nightByWeek[i]);
        if (chunk > 0) {
          nightByWeek[i] += chunk;
          remaining -= chunk;
          progressed = true;
        }
      }
      if (!progressed) break;
    }
    if (remaining > 0) warnings.push(`${label}: 야간 ${remaining}분을 근무 기록에 배치하지 못했습니다.`);

    usable.forEach((u, i) => {
      const { days, lengths } = plans[i];
      const week = period.weeks[u.week];
      lengths.forEach((len, n) => {
        const night = n === lengths.length - 1 ? nightByWeek[i] : 0;
        // Day shifts start at 10:00 unless that would run into the night window; then they end at 22:00 instead.
        const end = night > 0 ? NIGHT_START + night : Math.min(NORMAL_START + len, NIGHT_START);
        const start = night > 0 || NORMAL_START + len > NIGHT_START ? end - len : NORMAL_START;
        if (start < 0) warnings.push(`${label}: ${u.week + 1}주차 근무가 너무 길어 시작 시각이 전날로 넘어갑니다.`);
        shifts.push({
          id: `seed-legacy-${index}-${u.week}-${n}`,
          workerId,
          date: dateInWeek(week.start, startWeekday, days[n]),
          start: toClock(start),
          end: toClock(end),
          breaks: [],
          kind: "work",
        });
      });
    });

    workers.push({
      id: workerId, name: lw.name, hourlyWage: lw.wage, startDate: null, endDate: null,
      restWeekday: 0, contract, active: true,
    });
    legacy.push({ workerId, name: lw.name, pay: legacyPay(lw, basicInfo) });
  });

  return { workers, shifts, config, legacy, warnings };
}
