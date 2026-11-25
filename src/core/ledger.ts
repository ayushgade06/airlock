import { findLeaks } from './guard';
import { placeholdersIn } from './rehydrate';
import type { RunResult, VaultEntry } from './types';

export interface LedgerEvent {
  docId: string;
  model: string;
  inferenceSource: 'in_cloud';
  task: string;
  /** Exact text handed to the cloud model. Redacted by construction, re-verified here. */
  payload: string;
  charsSent: number;
  placeholdersSent: number;
  identifiersRedacted: number;
  identifiersSent: number;
  policyVersion: string;
}

export interface DocumentRecord {
  title: string;
  task: string;
  redactedInput: string;
  redactedOutput: string;
  entityCounts: Record<string, number>;
  route: { detect: string; generate: string; generateSource: string };
}

/** One ledger row per call that actually ran in the cloud; on-device runs leave no egress record. */
export function toLedgerEvent(r: RunResult, vault: VaultEntry[], policyVersion: string): LedgerEvent | null {
  if (r.generateSource !== 'in_cloud' || !r.payload) return null;
  return {
    docId: r.docId,
    model: r.model ?? 'unknown',
    inferenceSource: 'in_cloud',
    task: r.task,
    payload: r.payload,
    charsSent: r.payload.length,
    placeholdersSent: placeholdersIn(r.payload).length,
    identifiersRedacted: vault.length,
    identifiersSent: findLeaks(r.payload, vault).length,
    policyVersion,
  };
}

/** Firestore copy of a run. Raw on-device runs store no text at all (their output contains identifiers). */
export function toDocument(r: RunResult): DocumentRecord {
  const redacted = r.generateSource === 'in_cloud' || !!r.redactedInput;
  const input = redacted ? (r.redactedInput ?? '') : '';
  return {
    title: redacted ? input.replace(/\s+/g, ' ').trim().slice(0, 60) : '',
    task: r.task,
    redactedInput: input,
    redactedOutput: redacted ? (r.redactedOutput ?? '') : '',
    entityCounts: r.entityCounts as Record<string, number>,
    route: { detect: r.detectSource, generate: r.redactedInput ? 'cloud_redacted' : 'device_raw', generateSource: r.generateSource },
  };
}
