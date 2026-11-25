import { createStore, del, get, set } from 'idb-keyval';
import type { VaultEntry } from './types';

/**
 * Everything that contains real identifiers lives here and nowhere else:
 * IndexedDB on this device, encrypted with AES-GCM under a non-extractable
 * WebCrypto key (the key itself cannot be read out by script, only used).
 */
export interface LocalRecord {
  docId: string;
  vault: VaultEntry[];
  /** Final output with real names (or raw on-device output). */
  finalText: string;
  createdAt: number;
}

const store = createStore('airlock', 'vault');
let keyPromise: Promise<CryptoKey> | null = null;

function getKey(): Promise<CryptoKey> {
  keyPromise ??= (async () => {
    const existing = await get<CryptoKey>('__key', store);
    if (existing) return existing;
    const k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    await set('__key', k, store);
    return k;
  })();
  return keyPromise;
}

export async function saveLocal(rec: LocalRecord): Promise<void> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await getKey(), new TextEncoder().encode(JSON.stringify(rec)));
  await set(rec.docId, { iv, data }, store);
}

export async function loadLocal(docId: string): Promise<LocalRecord | null> {
  const box = await get<{ iv: Uint8Array<ArrayBuffer>; data: ArrayBuffer }>(docId, store);
  if (!box) return null;
  try {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: box.iv }, await getKey(), box.data);
    return JSON.parse(new TextDecoder().decode(plain)) as LocalRecord;
  } catch {
    return null; // key rotated / data corrupted: treat as absent
  }
}

export const deleteLocal = (docId: string) => del(docId, store);
