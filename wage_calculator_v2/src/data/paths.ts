export const paths = {
  settings: (uid: string) => `users/${uid}/v2/settings`,
  configs: (uid: string) => `users/${uid}/v2/configs`,
  config: (uid: string, id: string) => `users/${uid}/v2/configs/${id}`,
  rules: (uid: string) => `users/${uid}/v2/rules`,
  rule: (uid: string, id: string) => `users/${uid}/v2/rules/${id}`,
  workers: (uid: string) => `users/${uid}/v2/workers`,
  worker: (uid: string, id: string) => `users/${uid}/v2/workers/${id}`,
  shiftsRoot: (uid: string) => `users/${uid}/v2/shifts`,
  shiftsMonth: (uid: string, ym: string) => `users/${uid}/v2/shifts/${ym}`,
  shift: (uid: string, ym: string, id: string) => `users/${uid}/v2/shifts/${ym}/${id}`,
};

/** "2026-10-07" -> "2026-10" */
export function monthKeyOf(date: string): string {
  return date.slice(0, 7);
}
