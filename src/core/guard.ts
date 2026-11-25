import { tokenRe } from './redact';
import type { VaultEntry } from './types';

export class EgressViolation extends Error {
  constructor(public readonly found: string[]) {
    super(`Egress blocked: ${found.length} identifier(s) present in outbound payload`);
    this.name = 'EgressViolation';
  }
}

/**
 * The privacy invariant, enforced deterministically before every cloud call and
 * every Firestore write: no vault value (or alias) may appear in the payload,
 * not even re-cased, re-spaced, or with its digits re-formatted.
 */
export function findLeaks(payload: string, vault: VaultEntry[]): string[] {
  // Join digit groups split by spaces/dashes/dots/brackets: "98201 44321" → "9820144321".
  const digits = payload.replace(/(?<=\d)[\s().\-/]+(?=\d)/g, '');
  const found = new Set<string>();
  for (const v of vault) {
    for (const value of [v.original, ...v.aliases]) {
      let d = value.replace(/\D/g, '');
      // "+91 98201 44321" also leaks as "98201 44321": compare the national number.
      if (v.type === 'PHONE' && d.length > 10) d = d.slice(-10);
      const digitLeak = d.length >= 6 && digits.includes(d);
      const textLeak = value.trim().length >= 3 && tokenRe(value.trim(), 'iu').test(payload);
      if (digitLeak || textLeak) found.add(value);
    }
  }
  return [...found];
}

export function assertNoLeak(payload: string, vault: VaultEntry[]): void {
  const found = findLeaks(payload, vault);
  if (found.length) throw new EgressViolation(found);
}
