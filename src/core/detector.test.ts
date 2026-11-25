import { describe, expect, it, vi } from 'vitest';
import { chunkText } from './chunk';
import { detectAll, detectWithNano, validateEntities } from './detector';

describe('chunkText', () => {
  it('returns one chunk for short text', () => expect(chunkText('hello', 100)).toEqual([{ text: 'hello', offset: 0 }]));
  it('returns nothing for empty text', () => expect(chunkText('', 100)).toEqual([]));
  it('covers the whole text with offsets that match', () => {
    const text = Array.from({ length: 60 }, (_, i) => `Sentence ${i} about Rahul Deshpande.`).join(' ');
    const chunks = chunkText(text, 300, 50);
    expect(chunks.length).toBeGreaterThan(3);
    for (const c of chunks) {
      expect(c.text.length).toBeLessThanOrEqual(300);
      expect(text.slice(c.offset, c.offset + c.text.length)).toBe(c.text);
    }
    expect(chunks.at(-1)!.offset + chunks.at(-1)!.text.length).toBe(text.length);
  });
  it('prefers paragraph boundaries', () => {
    const text = 'a'.repeat(200) + '\n\n' + 'b'.repeat(200);
    expect(chunkText(text, 300, 0)[0].text.endsWith('\n')).toBe(true);
  });
});

describe('validateEntities', () => {
  const chunk = 'Rahul Deshpande saw Dr. Meera Kulkarni in Pune for knee pain, age 34.';
  it('keeps verbatim substrings', () => {
    const r = validateEntities('{"entities":[{"text":"Rahul Deshpande","type":"PERSON"},{"text":"Pune","type":"LOCATION"}]}', chunk);
    expect(r).toEqual([{ text: 'Rahul Deshpande', type: 'PERSON' }, { text: 'Pune', type: 'PLACE' }]);
  });
  it('drops hallucinated / paraphrased entities', () => {
    expect(validateEntities('{"entities":[{"text":"R. Deshpande","type":"PERSON"},{"text":"Mumbai","type":"PLACE"}]}', chunk)).toEqual([]);
  });
  it('drops stopwords, short items and ages', () => {
    expect(validateEntities('{"entities":[{"text":"pain","type":"OTHER"},{"text":"34","type":"PERSON"},{"text":"R","type":"PERSON"}]}', chunk)).toEqual([]);
  });
  it('maps OTHER to ID and filters disabled types', () => {
    const c = 'card AB-99812';
    expect(validateEntities('{"entities":[{"text":"AB-99812","type":"OTHER"}]}', c)).toEqual([{ text: 'AB-99812', type: 'ID' }]);
    expect(validateEntities('{"entities":[{"text":"AB-99812","type":"OTHER"}]}', c, ['PERSON'])).toEqual([]);
  });
  it('throws on malformed JSON so the caller can retry', () => {
    expect(() => validateEntities('{"entities": [', chunk)).toThrow();
    expect(() => validateEntities('{"foo": 1}', chunk)).toThrow();
  });
});

describe('detectWithNano (mocked on-device model)', () => {
  const text = 'Rahul Deshpande visited. Later rahul deshpande called from Pune.';
  it('locates every occurrence, names case-insensitively', async () => {
    const gen = vi.fn().mockResolvedValue({ text: '{"entities":[{"text":"Rahul Deshpande","type":"PERSON"},{"text":"Pune","type":"PLACE"}]}', source: 'on_device' });
    const r = await detectWithNano(text, gen);
    expect(r.filter((e) => e.type === 'PERSON').map((e) => e.start)).toEqual([0, 31]);
    for (const e of r) expect(text.slice(e.start, e.end).toLowerCase()).toBe(e.text.toLowerCase());
  });
  it('retries once on malformed JSON', async () => {
    const gen = vi.fn().mockResolvedValueOnce({ text: 'not json', source: 'on_device' }).mockResolvedValueOnce({ text: '{"entities":[{"text":"Pune","type":"PLACE"}]}', source: 'on_device' });
    const r = await detectWithNano(text, gen);
    expect(gen).toHaveBeenCalledTimes(2);
    expect(r.map((e) => e.text)).toEqual(['Pune']);
  });
  it('gives up on a chunk after two bad responses without throwing', async () => {
    const gen = vi.fn().mockResolvedValue({ text: '???', source: 'on_device' });
    expect(await detectWithNano(text, gen)).toEqual([]);
    expect(gen).toHaveBeenCalledTimes(2);
  });
  it('refuses a detector that ran off-device', async () => {
    const gen = vi.fn().mockResolvedValue({ text: '{"entities":[]}', source: 'in_cloud' });
    await expect(detectWithNano(text, gen)).rejects.toThrow(/off-device/);
  });
  it('reports progress per chunk', async () => {
    const gen = vi.fn().mockResolvedValue({ text: '{"entities":[]}', source: 'on_device' });
    const progress: number[] = [];
    await detectWithNano('x '.repeat(1000), gen, { chunkChars: 500, onProgress: (i) => progress.push(i) });
    expect(progress.length).toBeGreaterThan(3);
  });
});

describe('detectAll', () => {
  it('falls back to patterns when Nano throws', async () => {
    const gen = vi.fn().mockRejectedValue(new Error('UNSUPPORTED'));
    const r = await detectAll('Dr. Meera Kulkarni, 9822012345', gen);
    expect(r.usedNano).toBe(false);
    expect(r.nanoError).toMatch(/UNSUPPORTED/);
    expect(r.entities.map((e) => e.type).sort()).toEqual(['PERSON', 'PHONE']);
  });
  it('unions Nano and pattern results', async () => {
    const gen = vi.fn().mockResolvedValue({ text: '{"entities":[{"text":"Sahyadri Hospital","type":"ORG"}]}', source: 'on_device' });
    const r = await detectAll('Dr. Anand Joshi at Sahyadri Hospital', gen);
    expect(r.usedNano).toBe(true);
    expect(r.entities.map((e) => e.text)).toEqual(['Anand Joshi', 'Sahyadri Hospital']);
  });
});
