import type { Entity, EntityType } from './types';

/**
 * Deterministic identifier detection. Runs instantly on every keystroke and is
 * the only detector available when Gemini Nano is not (Lite shield).
 * `group` = capture group that holds the identifier (labels like "MRN:" or
 * honorifics like "Dr." stay in the text).
 */
interface Rule {
  type: EntityType;
  re: RegExp;
  group?: number;
}

const MONTH =
  '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)';
const NAME = "[A-Z][a-z]+(?:['-][A-Z]?[a-z]+)?";
// Names never span a line break ("Rahul Deshpande\nAge" must not swallow "Age").
const FULL_NAME = `${NAME}(?:[ \\t]+[A-Z]\\.?(?![A-Za-z]))?(?:[ \\t]+${NAME}){0,2}`;
const HONORIFIC = '(?:Dr|Mr|Mrs|Ms|Miss|Mx|Shri|Smt|Kum|Prof|Master|Baby|Sri)';
const RELATION =
  '(?:Patient(?:\\s+name)?|Name|Pt|Mother|Father|Wife|Husband|Son|Daughter|Spouse|Guardian|Caregiver|Brother|Sister|Referred\\s+by|Consultant|Physician|Therapist|Emergency\\s+contact|Next\\s+of\\s+kin|NOK)';

export const RULES: Rule[] = [
  { type: 'EMAIL', re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g },
  { type: 'URL', re: /\bhttps?:\/\/[^\s<>"')\]]+|\bwww\.[A-Za-z0-9-]+\.[^\s<>"')\]]+/g },
  { type: 'URL', re: /\b(?:\d{1,3}\.){3}\d{1,3}\b/g },
  // Identifiers with a label: keep the label, redact the value.
  {
    type: 'ID',
    re: /\b(?:MRN|UHID|IPD?\s?No|OPD\s?No|Reg(?:istration)?\.?\s?No|Patient\s?ID|Hospital\s?No|Policy\s?No|Insurance\s?No|ABHA(?:\s?(?:No|ID|number))?|Passport(?:\s?No)?|Licen[cs]e\s?No)\.?[\s:#-]*([A-Z0-9][A-Z0-9/-]{3,})/gi,
    group: 1,
  },
  { type: 'ID', re: /\b\d{2}-\d{4}-\d{4}-\d{4}\b/g }, // ABHA number
  { type: 'ID', re: /(?<![\d-])[2-9]\d{3}[\s-]?\d{4}[\s-]?\d{4}(?![\d-])/g }, // Aadhaar
  { type: 'ID', re: /\b[A-Z]{5}\d{4}[A-Z]\b/g }, // PAN
  { type: 'ID', re: /\b\d{3}-\d{2}-\d{4}\b/g }, // US SSN
  // Phones
  { type: 'PHONE', re: /(?:\+91[\s-]?|(?<![\d+])0|(?<![\d+]))[6-9](?:[\s-]?\d){9}(?!\d)/g }, // Indian mobile, any grouping (5-5, 4-3-3, 3-3-4…)
  { type: 'PHONE', re: /\+\d{1,3}[\s-]?\(?\d{1,4}\)?[\s-]?\d{3,4}[\s-]?\d{3,4}(?!\d)/g }, // international
  { type: 'PHONE', re: /\(\d{3}\)\s?\d{3}-\d{4}\b|\b\d{3}-\d{3}-\d{4}\b/g }, // US
  { type: 'PHONE', re: /(?<!\d)0\d{2,4}[\s-]\d{3,4}[\s-]?\d{3,4}(?!\d)/g }, // Indian landline
  // Dates
  { type: 'DATE', re: /\b\d{1,2}[/.-]\d{1,2}[/.-](?:\d{4}|\d{2})\b/g },
  { type: 'DATE', re: /\b\d{4}-\d{2}-\d{2}\b/g },
  { type: 'DATE', re: new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTH}\\.?,?\\s+\\d{4}\\b`, 'g') },
  { type: 'DATE', re: new RegExp(`\\b${MONTH}\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?,?\\s+\\d{4}\\b`, 'g') },
  // PIN codes only with an address cue (bare 6-digit numbers are too ambiguous).
  { type: 'PLACE', re: /\b(?:PIN(?:\s?code)?|Pincode)[\s:.-]*([1-9]\d{2}\s?\d{3})\b/gi, group: 1 },
  { type: 'PLACE', re: /(?<=[A-Z][a-z]+[\s,-]+)([1-9]\d{2}\s?\d{3})\b/g, group: 1 },
  // Institutions and streets by suffix ("Sahyadri Hospital", "Prabhat Road").
  {
    type: 'ORG',
    re: /\b(?:[A-Z][A-Za-z'&-]+[ \t]+){1,3}(?:Hospitals?|Clinic|Medical[ \t]+(?:Centre|Center|College)|Nursing[ \t]+Home|School|College|University|Pharmacy|Diagnostics|Labs?|Laboratories)\b/g,
  },
  { type: 'PLACE', re: /\b(?:\d+[ \t]+)?(?:[A-Z][a-z]+[ \t]+){1,2}(?:Road|Rd|Nagar|Society|Street|St|Lane|Marg|Colony|Chowk|Peth|Wadi)\b\.?/g },
  // ponytail: tiny gazetteer (India's 20 most populous cities + a few global hubs, chosen
  // independently of eval/notes.json) for the Lite shield; Gemini Nano covers the long tail.
  {
    type: 'PLACE',
    re: /\b(?:Mumbai|Delhi|New Delhi|Bengaluru|Bangalore|Hyderabad|Ahmedabad|Chennai|Kolkata|Surat|Pune|Jaipur|Lucknow|Kanpur|Nagpur|Indore|Thane|Bhopal|Visakhapatnam|Patna|Vadodara|London|New York|Singapore|Dubai|Toronto|Sydney)\b/g,
  },
  // People: honorific + capitalised name, or a relation label + name.
  { type: 'PERSON', re: new RegExp(`\\b${HONORIFIC}\\.?[ \\t]+(${FULL_NAME})`, 'g'), group: 1 },
  { type: 'PERSON', re: new RegExp(`\\b${RELATION}(?:[ \\t]*[:-][ \\t]*|[ \\t]+)(?:${HONORIFIC}\\.?[ \\t]+)?(${FULL_NAME})`, 'g'), group: 1 },
];

let seq = 0;
export const newId = (prefix = 'e') => `${prefix}${Date.now().toString(36)}${(seq++).toString(36)}`;

export function detectPatterns(text: string, enabled?: EntityType[]): Entity[] {
  const out: Entity[] = [];
  for (const rule of RULES) {
    if (enabled && !enabled.includes(rule.type)) continue;
    rule.re.lastIndex = 0;
    for (const m of text.matchAll(rule.re)) {
      const value = rule.group ? m[rule.group] : m[0];
      if (!value) continue;
      const offset = rule.group ? m[0].lastIndexOf(value) : 0;
      const start = (m.index ?? 0) + offset;
      const trimmed = value.replace(/[.,;:]+$/, '');
      out.push({ id: newId('p'), text: trimmed, type: rule.type, start, end: start + trimmed.length, source: 'pattern', enabled: true });
    }
  }
  return out;
}
