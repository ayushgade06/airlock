import type { Entity, EntityType, VaultEntry } from './types';

export const normalize = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();
const digitHeavy = (t: EntityType) => t === 'PHONE' || t === 'ID';
export const keyOf = (e: { text: string; type: EntityType }) =>
  digitHeavy(e.type) && /\d{4}/.test(e.text) ? e.type + ':' + e.text.replace(/\D/g, '') : normalize(e.text);

// Words that look like name parts but are not identifying on their own.
const NOT_ALIAS = new Set(['dr', 'mr', 'mrs', 'ms', 'miss', 'shri', 'smt', 'prof', 'kumar', 'kumari', 'bhai', 'ben', 'devi', 'the', 'and']);

/**
 * Assign stable placeholders in order of first appearance. Same normalised
 * surface → same placeholder. Multi-word PERSON names contribute their
 * unambiguous parts as aliases, so a later bare "Rahul" is redacted too.
 */
export function assignPlaceholders(entities: Entity[]): VaultEntry[] {
  const ordered = entities.filter((e) => e.enabled).sort((a, b) => a.start - b.start);
  const byKey = new Map<string, VaultEntry>();
  const counters: Partial<Record<EntityType, number>> = {};
  for (const e of ordered) {
    const k = keyOf(e);
    if (byKey.has(k)) continue;
    const n = (counters[e.type] = (counters[e.type] ?? 0) + 1);
    byKey.set(k, { placeholder: `[${e.type}_${n}]`, original: e.text.trim(), type: e.type, aliases: [] });
  }
  const vault = [...byKey.values()];

  // Alias candidates: parts of multi-word person names.
  const owners = new Map<string, VaultEntry[]>();
  const fullNames = new Set(vault.filter((v) => v.type === 'PERSON').map((v) => normalize(v.original)));
  for (const v of vault) {
    if (v.type !== 'PERSON') continue;
    const parts = v.original.split(/\s+/);
    if (parts.length < 2) continue;
    for (const p of parts) {
      const w = p.replace(/[.,]/g, '');
      if (w.length < 3 || NOT_ALIAS.has(w.toLowerCase())) continue;
      const list = owners.get(w) ?? [];
      list.push(v);
      owners.set(w, list);
    }
  }
  for (const [word, list] of owners) {
    if (fullNames.has(word.toLowerCase())) continue; // already its own entry
    if (list.length === 1) list[0].aliases.push(word);
    else {
      // Shared surname (e.g. two Deshpandes): give the bare word its own placeholder
      // instead of guessing which person it refers to.
      const n = (counters.PERSON = (counters.PERSON ?? 0) + 1);
      vault.push({ placeholder: `[PERSON_${n}]`, original: word, type: 'PERSON', aliases: [] });
    }
  }
  return vault;
}

export function countByType(vault: VaultEntry[]): Partial<Record<EntityType, number>> {
  const out: Partial<Record<EntityType, number>> = {};
  for (const v of vault) out[v.type] = (out[v.type] ?? 0) + 1;
  return out;
}
