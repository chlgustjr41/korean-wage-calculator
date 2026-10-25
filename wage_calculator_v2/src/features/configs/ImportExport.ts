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
