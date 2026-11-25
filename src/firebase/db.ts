import {
  collection,
  doc,
  initializeFirestore,
  limit,
  onSnapshot,
  orderBy,
  persistentLocalCache,
  persistentMultipleTabManager,
  query,
  serverTimestamp,
  setDoc,
  type Timestamp,
} from 'firebase/firestore';
import { assertNoLeak } from '../core/guard';
import { toDocument, toLedgerEvent, type DocumentRecord, type LedgerEvent } from '../core/ledger';
import type { RunResult, VaultEntry } from '../core/types';
import { log } from '../lib/log';
import { app } from './app';
import './appCheck';
import { userReady } from './auth';

// Offline-first: writes queue in IndexedDB and sync when the network returns.
export const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });

export type Stored<T> = T & { id: string; createdAt: Date | null };

/**
 * Persist a run: a redacted document always, a ledger event only if the
 * generation actually ran in the cloud. Every string is re-checked by the
 * egress guard first. Firestore rules independently reject unknown fields and
 * any ledger row with identifiersSent != 0.
 */
export async function recordRun(result: RunResult, vault: VaultEntry[], policyVersion: string): Promise<void> {
  const { uid } = await userReady;
  const document = toDocument(result);
  assertNoLeak(JSON.stringify(document), vault);
  const writes: Promise<void>[] = [setDoc(doc(db, 'users', uid, 'documents', result.docId), { ...document, createdAt: serverTimestamp() })];
  const event = toLedgerEvent(result, vault, policyVersion);
  if (event) {
    assertNoLeak(JSON.stringify(event), vault);
    if (event.identifiersSent !== 0) throw new Error('Ledger invariant violated');
    writes.push(setDoc(doc(collection(db, 'users', uid, 'ledger')), { ...event, createdAt: serverTimestamp() }));
  }
  log('db.record', { docId: result.docId, ledger: Boolean(event) });
  // Resolves when the server acknowledges; offline it stays pending (queued locally).
  await Promise.all(writes);
}

function watch<T>(sub: 'ledger' | 'documents', max: number, cb: (rows: Stored<T>[]) => void, onError: (e: Error) => void) {
  let unsub = () => {};
  let cancelled = false;
  userReady
    .then(({ uid }) => {
      if (cancelled) return;
      unsub = onSnapshot(
        query(collection(db, 'users', uid, sub), orderBy('createdAt', 'desc'), limit(max)),
        (snap) =>
          cb(
            snap.docs.map((d) => {
              const data = d.data({ serverTimestamps: 'estimate' }) as T & { createdAt?: Timestamp };
              return { ...data, id: d.id, createdAt: data.createdAt?.toDate?.() ?? null };
            }),
          ),
        onError,
      );
    })
    .catch(onError);
  return () => {
    cancelled = true;
    unsub();
  };
}

export const watchLedger = (cb: (rows: Stored<LedgerEvent>[]) => void, onError: (e: Error) => void) => watch<LedgerEvent>('ledger', 200, cb, onError);
export const watchDocuments = (cb: (rows: Stored<DocumentRecord>[]) => void, onError: (e: Error) => void) =>
  watch<DocumentRecord>('documents', 50, cb, onError);
