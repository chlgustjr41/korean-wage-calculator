// The pay formula of the old calculator (wage_calculator), kept here so imported data can be compared with it.
// Pure TypeScript, no React or Firebase.

export interface LegacyBasicInfo {
  holidayAllowanceMinimumWorkTime: number;
  lateNightWorkMultiplier: number;
  minimumWage: number;
  weeklyWorkingDays: number;
}

export interface LegacyWorkerInput {
  wage: number;
  /** One "HH:MM" (or "") per week. HH may exceed 24. */
  weeklyHours: string[];
  /** [day "HH:MM", night "HH:MM"]; "" means zero. */
  dayNightHours: string[];
}

export interface LegacyPay {
  base: number;
  night: number;
  weeklyRest: number;
  total: number;
  weeklyRestHours: number;
}

/** "142:40" -> 8560. An empty string is 0. HH may be larger than 24. */
export function parseHHMM(s: string): number {
  const text = (s ?? "").trim();
  if (text === "") return 0;
  const m = /^(\d+):(\d{1,2})$/.exec(text);
  if (!m) throw new Error(`시간 형식이 올바르지 않습니다: "${s}"`);
  return Number(m[1]) * 60 + Number(m[2]);
}

export function legacyPay(worker: LegacyWorkerInput, basicInfo: LegacyBasicInfo): LegacyPay {
  const dayHours = parseHHMM(worker.dayNightHours[0] ?? "") / 60;
  const nightHours = parseHHMM(worker.dayNightHours[1] ?? "") / 60;
  const base = dayHours * worker.wage;
  const night = nightHours * basicInfo.minimumWage * basicInfo.lateNightWorkMultiplier;

  let weeklyRestHours = 0;
  for (const w of worker.weeklyHours) {
    const hours = parseHHMM(w) / 60;
    if (hours >= basicInfo.holidayAllowanceMinimumWorkTime) weeklyRestHours += hours / basicInfo.weeklyWorkingDays;
  }
  const weeklyRest = weeklyRestHours * basicInfo.minimumWage;
  return { base, night, weeklyRest, total: base + night + weeklyRest, weeklyRestHours };
}
