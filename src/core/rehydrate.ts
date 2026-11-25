import type { Integrity, VaultEntry } from './types';

export const PLACEHOLDER_RE = /\[\s*(PERSON|PLACE|ORG|DATE|PHONE|EMAIL|ID|URL)[\s_-]*(\d+)\s*\]/gi;

const canon = (type: string, n: string) => `[${type.toUpperCase()}_${Number(n)}]`;

/** Restore real values locally. Tolerates model variants like `[ person_1 ]`. */
export function rehydrate(output: string, vault: VaultEntry[]): { text: string } & Integrity {
  const map = new Map(vault.map((v) => [v.placeholder, v.original]));
  const used = new Set<string>();
  const unknown = new Set<string>();
  const text = output.replace(PLACEHOLDER_RE, (raw, type: string, n: string) => {
    const ph = canon(type, n);
    const original = map.get(ph);
    if (original === undefined) {
      unknown.add(ph);
      return raw;
    }
    used.add(ph);
    return original;
  });
  const missing = vault.map((v) => v.placeholder).filter((p) => !used.has(p));
  return { text, used: [...used], unknown: [...unknown], missing };
}

/** Rehydrate every string inside a JSON value (structured-output tasks). */
export function rehydrateJson<T>(value: T, vault: VaultEntry[]): T {
  if (typeof value === 'string') return rehydrate(value, vault).text as T;
  if (Array.isArray(value)) return value.map((v) => rehydrateJson(v, vault)) as T;
  if (value && typeof value === 'object')
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, rehydrateJson(v, vault)])) as T;
  return value;
}

/** Placeholders present in a string, canonicalised. */
export function placeholdersIn(s: string): string[] {
  return [...new Set([...s.matchAll(PLACEHOLDER_RE)].map((m) => canon(m[1], m[2])))];
}
