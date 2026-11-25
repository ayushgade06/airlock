import { assignPlaceholders } from './placeholders';
import { redact, tokenRe } from './redact';
import type { Entity, EntityType } from './types';

export interface EvalNote {
  id: string;
  text: string;
  gold: [string, EntityType][];
}
export interface NoteScore {
  id: string;
  gold: { text: string; type: EntityType; detected: boolean; leaked: boolean }[];
  predicted: { text: string; correct: boolean }[];
  ms: number;
}
export interface Summary {
  byType: Partial<Record<EntityType, { gold: number; detected: number; recall: number }>>;
  recall: number;
  precision: number;
  leakRate: number;
  gold: number;
  leaked: number;
  avgMs: number;
}

const lc = (s: string) => s.toLowerCase();
const overlaps = (a: string, b: string) => {
  const x = lc(a), y = lc(b);
  return x === y || (x.length >= 3 && y.includes(x)) || (y.length >= 3 && x.includes(y));
};

/**
 * detected: some prediction overlaps the gold value.
 * leaked: the gold value still appears in the redacted text (what the cloud would see).
 * correct (precision): a prediction overlaps some gold value.
 */
export function scoreNote(note: EvalNote, entities: Entity[], ms = 0): NoteScore {
  const enabled = entities.filter((e) => e.enabled);
  const vault = assignPlaceholders(enabled);
  const redacted = redact(note.text, enabled, vault);
  const preds = [...new Map(enabled.map((e) => [lc(e.text), e.text])).values()];
  return {
    id: note.id,
    gold: note.gold.map(([text, type]) => ({
      text,
      type,
      detected: preds.some((p) => overlaps(p, text)),
      // Strict: for people, ANY surviving name part (e.g. the surname) counts as a leak.
      leaked: (type === 'PERSON' ? text.split(/\s+/).filter((w) => w.length >= 3) : [text]).some((w) => tokenRe(w, 'iu').test(redacted)),
    })),
    predicted: preds.map((p) => ({ text: p, correct: note.gold.some(([g]) => overlaps(p, g)) })),
    ms,
  };
}

export function summarize(scores: NoteScore[]): Summary {
  const byType: Summary['byType'] = {};
  let gold = 0, detected = 0, leaked = 0, preds = 0, correct = 0, ms = 0;
  for (const s of scores) {
    ms += s.ms;
    for (const g of s.gold) {
      const t = (byType[g.type] ??= { gold: 0, detected: 0, recall: 0 });
      t.gold++;
      gold++;
      if (g.detected) (t.detected++, detected++);
      if (g.leaked) leaked++;
    }
    preds += s.predicted.length;
    correct += s.predicted.filter((p) => p.correct).length;
  }
  for (const t of Object.values(byType)) t!.recall = t!.gold ? t!.detected / t!.gold : 0;
  return {
    byType,
    recall: gold ? detected / gold : 0,
    precision: preds ? correct / preds : 1,
    leakRate: gold ? leaked / gold : 0,
    gold,
    leaked,
    avgMs: scores.length ? ms / scores.length : 0,
  };
}
