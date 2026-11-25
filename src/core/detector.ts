import { chunkText } from './chunk';
import { mergeEntities } from './merge';
import { detectPatterns, newId } from './patterns';
import { tokenRe } from './redact';
import type { Entity, EntityType } from './types';

export const DETECTOR_SYSTEM = `You are a de-identification engine for clinical notes. Extract every piece of text that could identify a real person or place:
- PERSON: names of patients, relatives, clinicians, anyone (first names and surnames too)
- PLACE: cities, towns, localities, streets, addresses, buildings, PIN/ZIP codes (anything smaller than a country)
- ORG: hospitals, clinics, labs, employers, schools, insurers
- DATE: calendar dates tied to the person (birth, visit, admission, surgery)
- PHONE, EMAIL, ID: phone numbers, email addresses, record/ID/policy numbers
Copy each item EXACTLY as written in the input, character for character. Do not paraphrase, translate or normalise.
Never include medical terms, diagnoses, drug names, doses, body parts, ages, or generic roles like "patient", "doctor", "mother".
If nothing is found, return {"entities": []}.`;

export const ENTITY_SCHEMA = {
  type: 'object',
  properties: {
    entities: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          text: { type: 'string' },
          type: { type: 'string', enum: ['PERSON', 'PLACE', 'ORG', 'DATE', 'PHONE', 'EMAIL', 'ID', 'OTHER'] },
        },
        required: ['text', 'type'],
      },
    },
  },
  required: ['entities'],
} as const;

export const detectorPrompt = (chunk: string) => `Text:\n"""\n${chunk}\n"""`;

export type GenerateFn = (prompt: string) => Promise<{ text: string; source?: string }>;

const STOP = new Set(
  'patient doctor dr hospital clinic left right mother father wife husband son daughter physiotherapist physio therapist nurse consultant today yesterday tomorrow morning evening night week weeks month months year years india opd ipd icu er ward home school office pain'.split(
    ' ',
  ),
);

const TYPE_MAP: Record<string, EntityType> = {
  PERSON: 'PERSON', NAME: 'PERSON', PLACE: 'PLACE', LOCATION: 'PLACE', ADDRESS: 'PLACE', ORG: 'ORG', ORGANIZATION: 'ORG',
  DATE: 'DATE', PHONE: 'PHONE', EMAIL: 'EMAIL', ID: 'ID', OTHER: 'ID', URL: 'URL',
};

interface RawEntity {
  text?: unknown;
  type?: unknown;
}

/** Parse + validate model output: keep only verbatim substrings of the chunk. */
export function validateEntities(json: string, chunk: string, enabled?: EntityType[]): { text: string; type: EntityType }[] {
  const parsed = JSON.parse(json) as { entities?: RawEntity[] };
  if (!parsed || !Array.isArray(parsed.entities)) throw new SyntaxError('entities[] missing');
  const out: { text: string; type: EntityType }[] = [];
  for (const e of parsed.entities) {
    if (typeof e?.text !== 'string' || typeof e.type !== 'string') continue;
    const text = e.text.trim().replace(/[.,;:]+$/, '');
    const type = TYPE_MAP[e.type.toUpperCase()];
    if (!type || text.length < 2) continue;
    if (!chunk.includes(text)) continue; // hallucinated or paraphrased → drop
    if (STOP.has(text.toLowerCase())) continue;
    if (/^\d{1,3}$/.test(text)) continue; // ages, counts
    if (enabled && !enabled.includes(type)) continue;
    out.push({ text, type });
  }
  return out;
}

/** Find every occurrence of each detected value in the full text. */
export function locate(text: string, found: { text: string; type: EntityType }[]): Entity[] {
  const out: Entity[] = [];
  const seen = new Set<string>();
  for (const f of found) {
    const k = f.type + '|' + f.text.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    const flags = f.type === 'PERSON' || f.type === 'PLACE' || f.type === 'ORG' ? 'giu' : 'gu';
    for (const m of text.matchAll(tokenRe(f.text, flags)))
      out.push({ id: newId('n'), text: m[0], type: f.type, start: m.index!, end: m.index! + m[0].length, source: 'nano', enabled: true });
  }
  return out;
}

export interface DetectOptions {
  chunkChars?: number;
  enabled?: EntityType[];
  onProgress?: (done: number, total: number) => void;
  log?: (event: string, data?: unknown) => void;
}

/** On-device NER over each chunk, sequentially (one local model, avoid contention). */
export async function detectWithNano(text: string, generate: GenerateFn, opts: DetectOptions = {}): Promise<Entity[]> {
  const chunks = chunkText(text, opts.chunkChars ?? 4800, 200);
  const found: { text: string; type: EntityType }[] = [];
  for (let i = 0; i < chunks.length; i++) {
    opts.onProgress?.(i, chunks.length);
    const chunk = chunks[i].text;
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await generate(detectorPrompt(chunk));
      if (res.source && res.source !== 'on_device') throw new Error('Detector ran off-device; aborting (raw text must stay local).');
      try {
        found.push(...validateEntities(res.text, chunk, opts.enabled));
        break;
      } catch (e) {
        opts.log?.('detector.parse_error', { chunk: i, attempt, error: String(e) });
      }
    }
  }
  opts.onProgress?.(chunks.length, chunks.length);
  return locate(text, found);
}

/** Pattern layer always; Nano layer when available. Never throws because of Nano. */
export async function detectAll(
  text: string,
  generate: GenerateFn | null,
  opts: DetectOptions = {},
): Promise<{ entities: Entity[]; usedNano: boolean; nanoError?: string }> {
  const patterns = detectPatterns(text, opts.enabled);
  if (!generate) return { entities: mergeEntities(patterns), usedNano: false };
  try {
    const nano = await detectWithNano(text, generate, opts);
    return { entities: mergeEntities(patterns, nano), usedNano: true };
  } catch (e) {
    opts.log?.('detector.failed', String(e));
    return { entities: mergeEntities(patterns), usedNano: false, nanoError: e instanceof Error ? e.message : String(e) };
  }
}
