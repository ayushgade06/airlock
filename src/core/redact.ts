import { keyOf } from './placeholders';
import type { Entity, VaultEntry } from './types';

export const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Matches `s` as a whole token: not glued to other letters/digits. */
export const tokenRe = (s: string, flags = 'gu') =>
  new RegExp(`(?<![\\p{L}\\p{N}])${escapeRe(s).replace(/\s+/g, '\\s+')}(?![\\p{L}\\p{N}])`, flags);

interface Span {
  start: number;
  end: number;
  placeholder: string;
}

/**
 * Replace every identifier with its placeholder. Covers the reviewed entity
 * spans, every other occurrence of each vault value (names case-insensitively),
 * and unambiguous name parts (aliases).
 */
export function redact(text: string, entities: Entity[], vault: VaultEntry[]): string {
  const spans: Span[] = [];
  const byKey = new Map(vault.map((v) => [keyOf({ text: v.original, type: v.type }), v]));
  for (const e of entities) {
    if (!e.enabled) continue;
    const v = byKey.get(keyOf(e));
    if (v) spans.push({ start: e.start, end: e.end, placeholder: v.placeholder });
  }
  for (const v of vault) {
    const ci = v.type === 'PERSON' || v.type === 'PLACE' || v.type === 'ORG' ? 'i' : '';
    for (const m of text.matchAll(tokenRe(v.original, 'gu' + ci)))
      spans.push({ start: m.index!, end: m.index! + m[0].length, placeholder: v.placeholder });
    for (const a of v.aliases)
      for (const m of text.matchAll(tokenRe(a))) spans.push({ start: m.index!, end: m.index! + m[0].length, placeholder: v.placeholder });
  }
  // Longest span wins on overlap, then replace right-to-left so offsets stay valid.
  spans.sort((a, b) => b.end - b.start - (a.end - a.start) || a.start - b.start);
  const kept: Span[] = [];
  for (const s of spans) if (!kept.some((k) => s.start < k.end && k.start < s.end)) kept.push(s);
  kept.sort((a, b) => b.start - a.start);
  let out = text;
  for (const s of kept) out = out.slice(0, s.start) + s.placeholder + out.slice(s.end);
  return out;
}
