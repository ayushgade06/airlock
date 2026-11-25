import { describe, expect, it } from 'vitest';
import { detectPatterns } from './patterns';
import type { EntityType } from './types';

const found = (text: string, type?: EntityType) =>
  detectPatterns(text)
    .filter((e) => !type || e.type === type)
    .map((e) => e.text);

describe('patterns: positives', () => {
  it.each([
    ['EMAIL', 'mail priya.nair@example.com today', 'priya.nair@example.com'],
    ['EMAIL', 'contact: a_b+c@clinic.co.in', 'a_b+c@clinic.co.in'],
    ['EMAIL', 'X.Y@hospital.org.', 'X.Y@hospital.org'],
    ['PHONE', 'ph +91 98201 44321.', '+91 98201 44321'],
    ['PHONE', 'call 9822012345 now', '9822012345'],
    ['PHONE', 'mob: +91-9876543210', '+91-9876543210'],
    ['PHONE', 'tel 098201 44321', '098201 44321'],
    ['PHONE', 'landline 020-2565 1180', '020-2565 1180'],
    ['PHONE', 'US (415) 555-0132', '(415) 555-0132'],
    ['PHONE', 'UK +44 20 7946 0958', '+44 20 7946 0958'],
    ['ID', 'Aadhaar 4821 7730 9912', '4821 7730 9912'],
    ['ID', 'aadhaar 482177309912', '482177309912'],
    ['ID', 'PAN ABCDE1234F', 'ABCDE1234F'],
    ['ID', 'UHID PN-448812,', 'PN-448812'],
    ['ID', 'MRN: 77120345', '77120345'],
    ['ID', 'IP No. 2026/1189', '2026/1189'],
    ['ID', 'SSN 123-45-6789', '123-45-6789'],
    ['ID', 'ABHA 12-3456-7890-1234', '12-3456-7890-1234'],
    ['DATE', 'seen 12/03/2026', '12/03/2026'],
    ['DATE', 'seen 12-03-2026', '12-03-2026'],
    ['DATE', 'on 2026-11-20 at', '2026-11-20'],
    ['DATE', 'Visit 25 November 2026.', '25 November 2026'],
    ['DATE', 'on March 12, 2026', 'March 12, 2026'],
    ['DATE', 'review, 3 Dec 2026.', '3 Dec 2026'],
    ['URL', 'see https://example.com/report?id=9', 'https://example.com/report?id=9'],
    ['URL', 'from 192.168.1.20 host', '192.168.1.20'],
    ['PLACE', 'Kothrud, Pune 411038. Works', '411038'],
    ['PLACE', 'PIN: 560 034', '560 034'],
    ['PERSON', 'Referred by Dr. Meera Kulkarni (physio)', 'Meera Kulkarni'],
    ['PERSON', 'Mrs. Lakshmi Iyer, 67F', 'Lakshmi Iyer'],
    ['PERSON', 'Patient: Rahul Deshpande, 34 M', 'Rahul Deshpande'],
    ['PERSON', 'Wife Sunita Deshpande (982...)', 'Sunita Deshpande'],
    ['PERSON', 'Smt Kamala Devi Rao attended', 'Kamala Devi Rao'],
  ] as [EntityType, string, string][])('%s in %j', (type, text, expected) => {
    expect(found(text, type)).toContain(expected);
  });
});

describe('patterns: negatives', () => {
  it.each([
    ['BP 120/80 and HR 72', 'DATE'],
    ['Etoricoxib 60 mg OD x 5 days', 'PHONE'],
    ['ROM 0-110 degrees', 'DATE'],
    ['pain 6/10', 'DATE'],
    ['Vitamin D3 60000 IU', 'ID'],
    ['dose 650 mg TDS', 'PHONE'],
    ['code 123456 in the system', 'PLACE'],
    ['Patient: reports pain', 'PERSON'],
    ['Patient: Rahul Deshpande\nAge 34', 'PERSON'],
  ] as [string, EntityType][])('%j has no unexpected %s', (text, type) => {
    const hits = found(text, type);
    if (text.includes('Rahul')) expect(hits).toEqual(['Rahul Deshpande']);
    else expect(hits).toEqual([]);
  });

  it('keeps the label, redacts only the value', () => {
    const e = detectPatterns('MRN: 77120345').find((x) => x.type === 'ID')!;
    expect('MRN: 77120345'.slice(e.start, e.end)).toBe('77120345');
  });

  it('offsets always point at the reported text', () => {
    const text = 'Dr. Meera Kulkarni, ph +91 98201 44321, seen 12/03/2026, mail a@b.co';
    for (const e of detectPatterns(text)) expect(text.slice(e.start, e.end)).toBe(e.text);
  });

  it('respects enabled entity types', () => {
    expect(detectPatterns('ph 9822012345 on 12/03/2026', ['DATE']).map((e) => e.type)).toEqual(['DATE']);
  });
});
