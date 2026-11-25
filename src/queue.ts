import { createStore, get, set } from 'idb-keyval';
import { generateRedacted } from './core/pipeline';
import { taskById } from './core/tasks';
import type { TaskId, VaultEntry } from './core/types';
import { loadLocal, saveLocal } from './core/vault';
import { log } from './lib/log';

/**
 * Offline queue for heavy tasks. Jobs hold only REDACTED text; the vault for
 * each job is stored encrypted in the local vault store under the same docId.
 */
interface Job {
  docId: string;
  task: TaskId;
  prompt: string;
  redactedInput: string;
  usedNano: boolean;
  createdAt: number;
}

const store = createStore('airlock-queue', 'jobs');
const listeners = new Set<(n: number) => void>();
const read = async () => (await get<Job[]>('jobs', store)) ?? [];
const write = async (jobs: Job[]) => {
  await set('jobs', jobs, store);
  listeners.forEach((l) => l(jobs.length));
};

export const queueSize = async () => (await read()).length;
export const onQueueChange = (l: (n: number) => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export async function enqueue(j: { task: TaskId; prompt: string; redactedInput: string; vault: VaultEntry[]; usedNano: boolean }) {
  const docId = crypto.randomUUID();
  await saveLocal({ docId, vault: j.vault, finalText: '', createdAt: Date.now() });
  await write([...(await read()), { docId, task: j.task, prompt: j.prompt, redactedInput: j.redactedInput, usedNano: j.usedNano, createdAt: Date.now() }]);
  log('queue.add', { docId, task: j.task });
}

let running = false;
/** Run queued jobs now that we are online. Returns the labels of completed jobs. */
export async function processQueue(cloudModelName: string, policyVersion: string): Promise<string[]> {
  if (running || !navigator.onLine) return [];
  running = true;
  const done: string[] = [];
  try {
    const { realModels } = await import('./firebase/ai');
    const { recordRun } = await import('./firebase/db');
    const models = realModels(cloudModelName, false);
    for (const job of await read()) {
      const local = await loadLocal(job.docId);
      if (!local) continue;
      try {
        const task = taskById(job.task);
        const { result, vault } = await generateRedacted({ ...job, task, vault: local.vault }, models);
        await saveLocal({ ...local, finalText: result.finalText });
        await recordRun(result, vault, policyVersion).catch((e) => log('queue.db.error', String(e)));
        await write((await read()).filter((x) => x.docId !== job.docId));
        done.push(task.label);
        log('queue.done', { docId: job.docId });
      } catch (e) {
        log('queue.error', String(e));
        break; // keep the job; retry on the next online event
      }
    }
  } finally {
    running = false;
  }
  return done;
}
