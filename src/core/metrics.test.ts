import { describe, expect, it } from 'vitest';
import evalSet from '../../eval/notes.json';
import { scoreNote, summarize, type EvalNote } from './metrics';
import { mergeEntities } from './merge';
import { detectPatterns } from './patterns';
import type { Entity, EntityType } from './types';

const note: EvalNote = { id: 't', text: 'Rahul Deshpande in Pune, ph 9822012345.', gold: [['Rahul Deshpande', 'PERSON'], ['Pune', 'PLACE'], ['9822012345', 'PHONE']] };
const e = (text: string, type: EntityType): Entity => {
  const start = note.text.indexOf(text);
  return { id: text, text, type, start, end: start + text.length, source: 'nano', enabled: true };
};

describe('metrics', () => {
  it('perfect detection: recall 1, precision 1, no leaks', () => {
    const s = summarize([scoreNote(note, [e('Rahul Deshpande', 'PERSON'), e('Pune', 'PLACE'), e('9822012345', 'PHONE')])]);
    expect(s).toMatchObject({ recall: 1, precision: 1, leakRate: 0, gold: 3, leaked: 0 });
  });
  it('a miss lowers recall and counts as a leak', () => {
    const s = summarize([scoreNote(note, [e('Rahul Deshpande', 'PERSON'), e('9822012345', 'PHONE')])]);
    expect(s.recall).toBeCloseTo(2 / 3);
    expect(s.leaked).toBe(1);
    expect(s.byType.PLACE).toEqual({ gold: 1, detected: 0, recall: 0 });
  });
  it('a false positive lowers precision only', () => {
    const s = summarize([scoreNote(note, [e('Rahul Deshpande', 'PERSON'), e('Pune', 'PLACE'), e('9822012345', 'PHONE'), e('ph', 'ID')])]);
    expect(s.precision).toBe(0.75);
    expect(s.recall).toBe(1);
  });
  it('partial name detection counts as detected, but a surviving surname is a leak', () => {
    const s = scoreNote(note, [e('Rahul', 'PERSON')]);
    expect(s.gold[0].detected).toBe(true);
    expect(s.gold[0].leaked).toBe(true); // surviving surname "Deshpande" counts as a leak
  });
  it('disabled entities do not count', () => {
    expect(summarize([scoreNote(note, [{ ...e('Pune', 'PLACE'), enabled: false }])]).recall).toBe(0);
  });

  it('dataset: every gold label is a verbatim substring of its note', () => {
    for (const n of evalSet.notes as unknown as EvalNote[]) for (const [g] of n.gold) expect(n.text, n.id).toContain(g);
    expect(evalSet.notes).toHaveLength(25);
  });

  it('pattern-only baseline is measurable and leaves gaps for the on-device model', () => {
    const notes = evalSet.notes as unknown as EvalNote[];
    const s = summarize(notes.map((n) => scoreNote(n, mergeEntities(detectPatterns(n.text)))));
    expect(s.byType.PHONE!.recall).toBe(1);
    expect(s.byType.EMAIL!.recall).toBe(1);
    expect(s.byType.PERSON!.recall).toBeLessThan(0.5); // bare names need Gemini Nano
  });
});
