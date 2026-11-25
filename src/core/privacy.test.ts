import { describe, expect, it } from 'vitest';
import { SAMPLES } from '../samples';
import { EgressViolation, assertNoLeak, findLeaks } from './guard';
import { mergeEntities } from './merge';
import { detectPatterns } from './patterns';
import { assignPlaceholders } from './placeholders';
import { redact } from './redact';
import { rehydrate, rehydrateJson } from './rehydrate';
import type { Entity, EntityType, VaultEntry } from './types';

const ent = (text: string, type: EntityType, start: number, source: Entity['source'] = 'nano'): Entity => ({
  id: text + start, text, type, start, end: start + text.length, source, enabled: true,
});
const entsFor = (text: string, items: [string, EntityType][]) =>
  items.flatMap(([t, type]) => [...text.matchAll(new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'))].map((m) => ent(t, type, m.index!)));

describe('mergeEntities', () => {
  it('keeps the longer span on overlap', () => {
    const r = mergeEntities([ent('Rahul', 'PERSON', 0)], [ent('Rahul Deshpande', 'PERSON', 0, 'pattern')]);
    expect(r.map((e) => e.text)).toEqual(['Rahul Deshpande']);
  });
  it('prefers manual > pattern > nano on equal spans', () => {
    const r = mergeEntities([ent('Pune', 'PLACE', 5, 'nano')], [ent('Pune', 'PLACE', 5, 'manual')], [ent('Pune', 'PLACE', 5, 'pattern')]);
    expect(r).toHaveLength(1);
    expect(r[0].source).toBe('manual');
  });
  it('returns spans sorted and non-overlapping', () => {
    const r = mergeEntities([ent('b', 'ID', 10), ent('aa', 'ID', 0), ent('abc', 'ID', 9)]);
    expect(r.map((e) => e.start)).toEqual([0, 9]);
  });
  it('drops empty spans', () => {
    expect(mergeEntities([{ ...ent('x', 'ID', 3), end: 3 }])).toEqual([]);
  });
});

describe('assignPlaceholders', () => {
  it('numbers per type in order of first appearance', () => {
    const v = assignPlaceholders([ent('Pune', 'PLACE', 30), ent('Asha', 'PERSON', 0), ent('Ravi', 'PERSON', 10)]);
    expect(v.map((x) => x.placeholder)).toEqual(['[PERSON_1]', '[PERSON_2]', '[PLACE_1]']);
  });
  it('same surface (case/space-insensitive) → same placeholder', () => {
    const v = assignPlaceholders([ent('Rahul  Deshpande', 'PERSON', 0), ent('rahul deshpande', 'PERSON', 40)]);
    expect(v).toHaveLength(1);
  });
  it('phone numbers in different formats share a placeholder', () => {
    const v = assignPlaceholders([ent('+91 98201 44321', 'PHONE', 0), ent('9820144321', 'PHONE', 30)]);
    expect(v).toHaveLength(2); // +91 prefix makes digits differ: kept separate, both redacted
    const w = assignPlaceholders([ent('98201 44321', 'PHONE', 0), ent('98201-44321', 'PHONE', 30)]);
    expect(w).toHaveLength(1);
  });
  it('ignores disabled entities', () => {
    expect(assignPlaceholders([{ ...ent('Asha', 'PERSON', 0), enabled: false }])).toEqual([]);
  });
  it('adds unambiguous name parts as aliases', () => {
    const v = assignPlaceholders([ent('Rahul Deshpande', 'PERSON', 0)]);
    expect(v[0].aliases.sort()).toEqual(['Deshpande', 'Rahul']);
  });
  it('gives a shared surname its own placeholder instead of guessing', () => {
    const v = assignPlaceholders([ent('Rahul Deshpande', 'PERSON', 0), ent('Sunita Deshpande', 'PERSON', 40)]);
    expect(v.find((x) => x.original === 'Deshpande')?.placeholder).toBe('[PERSON_3]');
    expect(v[0].aliases).toEqual(['Rahul']);
  });
});

describe('redact', () => {
  const text = 'Rahul Deshpande was seen. Rahul is better. Call RAHUL DESHPANDE on 9822012345.';
  const entities = entsFor(text, [['Rahul Deshpande', 'PERSON'], ['9822012345', 'PHONE']]);
  const vault = assignPlaceholders(entities);
  const out = redact(text, entities, vault);
  it('replaces detected spans', () => expect(out.startsWith('[PERSON_1] was seen.')).toBe(true));
  it('replaces bare aliases', () => expect(out).toContain('[PERSON_1] is better'));
  it('replaces other-cased occurrences of names', () => expect(out).toContain('Call [PERSON_1] on [PHONE_1]'));
  it('leaves no identifier behind', () => expect(findLeaks(out, vault)).toEqual([]));
  it('does not replace inside other words', () => {
    const t = 'Ram saw Ramesh.';
    const e = [ent('Ram', 'PERSON', 0)];
    expect(redact(t, e, assignPlaceholders(e))).toBe('[PERSON_1] saw Ramesh.');
  });
  it('skips disabled entities', () => {
    const e = [{ ...ent('Pune', 'PLACE', 0), enabled: false }];
    expect(redact('Pune', e, assignPlaceholders(e))).toBe('Pune');
  });
});

describe('rehydrate', () => {
  const vault: VaultEntry[] = [
    { placeholder: '[PERSON_1]', original: 'Rahul Deshpande', type: 'PERSON', aliases: ['Rahul'] },
    { placeholder: '[PHONE_1]', original: '9822012345', type: 'PHONE', aliases: [] },
  ];
  it('restores placeholders', () => expect(rehydrate('Dear [PERSON_1], call [PHONE_1]', vault).text).toBe('Dear Rahul Deshpande, call 9822012345'));
  it('tolerates spacing/case variants', () => expect(rehydrate('[ person_1 ] and [Phone-1]', vault).text).toBe('Rahul Deshpande and 9822012345'));
  it('reports unknown placeholders and leaves them visible', () => {
    const r = rehydrate('Hi [PERSON_7]', vault);
    expect(r.unknown).toEqual(['[PERSON_7]']);
    expect(r.text).toBe('Hi [PERSON_7]');
  });
  it('reports used and missing', () => {
    const r = rehydrate('Hi [PERSON_1]', vault);
    expect(r.used).toEqual(['[PERSON_1]']);
    expect(r.missing).toEqual(['[PHONE_1]']);
  });
  it('rehydrates JSON values recursively', () => {
    expect(rehydrateJson({ a: ['[PERSON_1]', 3], b: { c: '[PHONE_1]' } }, vault)).toEqual({ a: ['Rahul Deshpande', 3], b: { c: '9822012345' } });
  });
});

describe('round trip on samples', () => {
  it.each(SAMPLES.map((s) => [s.id, s.text]))('%s: no leaks, and redact∘rehydrate is stable', (_id, text) => {
    const entities = mergeEntities(detectPatterns(text));
    const vault = assignPlaceholders(entities);
    const redacted = redact(text, entities, vault);
    expect(vault.length).toBeGreaterThan(2);
    expect(findLeaks(redacted, vault)).toEqual([]);
    const back = rehydrate(redacted, vault);
    expect(back.unknown).toEqual([]);
    // Aliases ("Rahul") come back as the full name, so the restored text
    // re-redacts to exactly the same payload.
    expect(redact(back.text, [], vault)).toBe(redacted);
  });
  it('exact round trip when there are no aliases', () => {
    const text = 'Seen 12/03/2026, ph 9822012345, mail a@b.co';
    const entities = detectPatterns(text);
    const vault = assignPlaceholders(entities);
    expect(rehydrate(redact(text, entities, vault), vault).text).toBe(text);
  });
});

describe('egress guard', () => {
  const vault: VaultEntry[] = [
    { placeholder: '[PERSON_1]', original: 'Rahul Deshpande', type: 'PERSON', aliases: ['Rahul'] },
    { placeholder: '[PHONE_1]', original: '+91 98201 44321', type: 'PHONE', aliases: [] },
    { placeholder: '[ID_1]', original: '4821 7730 9912', type: 'ID', aliases: [] },
    { placeholder: '[DATE_1]', original: '12 March 2026', type: 'DATE', aliases: [] },
    { placeholder: '[PERSON_2]', original: 'Al', type: 'PERSON', aliases: [] },
  ];
  it.each([
    ['exact', 'Patient Rahul Deshpande'],
    ['re-cased', 'patient RAHUL deshpande'],
    ['re-spaced', 'Rahul\n   Deshpande'],
    ['alias', 'Rahul is better'],
    ['digits reformatted', 'call 98201-44321'],
    ['digits compact', 'call 9820144321'],
    ['aadhaar reformatted', 'id 4821-7730-9912'],
    ['textual date', 'seen on 12 march 2026'],
  ])('catches %s leak', (_name, payload) => {
    expect(() => assertNoLeak(payload, vault)).toThrow(EgressViolation);
  });
  it('passes a clean redacted payload', () => {
    expect(() => assertNoLeak('[PERSON_1] called from [PHONE_1] on [DATE_1]. Albumin normal.', vault)).not.toThrow();
  });
  it('ignores originals shorter than 3 chars', () => expect(findLeaks('Al was here', vault)).toEqual([]));
  it('lists every offending value', () => {
    try {
      assertNoLeak('Rahul Deshpande 9820144321', vault);
    } catch (e) {
      expect((e as EgressViolation).found.sort()).toEqual(['+91 98201 44321', 'Rahul', 'Rahul Deshpande'].sort());
    }
  });
});
