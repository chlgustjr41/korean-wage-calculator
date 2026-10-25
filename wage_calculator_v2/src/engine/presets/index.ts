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
