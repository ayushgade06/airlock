import { detectAll, detectWithNano, type GenerateFn } from './detector';
import { assertNoLeak } from './guard';
import { assignPlaceholders, countByType } from './placeholders';
import { redact } from './redact';
import { placeholdersIn, rehydrate, rehydrateJson } from './rehydrate';
import { route } from './router';
import { buildPrompt } from './tasks';
import type { DeviceStatus, Entity, Integrity, Policy, RoutePlan, RunResult, Source, Task, VaultEntry } from './types';

export interface GenResult {
  text: string;
  source: Source;
  model?: string;
}

/** The three AI Logic model roles. Real instances live in src/firebase/ai.ts. */
export interface Models {
  /** ONLY_ON_DEVICE detector on RAW text; null when Gemini Nano is not ready. */
  detect: GenerateFn | null;
  /** ONLY_ON_DEVICE writer on RAW text. */
  local: (prompt: string, task: Task) => Promise<GenResult>;
  /** PREFER_IN_CLOUD writer on REDACTED text only. */
  cloud: (prompt: string, task: Task) => Promise<GenResult>;
}

export type Stage = 'detect' | 'review' | 'route' | 'generate' | 'restore' | 'log';
export type StageStatus = 'idle' | 'active' | 'done' | 'skipped' | 'error';
export type OnStage = (stage: Stage, status: StageStatus, detail?: string) => void;

export interface Context {
  device: DeviceStatus;
  online: boolean;
  policy: Policy;
  override?: 'keep_on_device';
}

export interface Prepared {
  task: Task;
  text: string;
  plan: RoutePlan;
  entities: Entity[];
  usedNano: boolean;
  nanoError?: string;
  timings: Record<string, number>;
}

const now = () => performance.now();
const newDocId = () => crypto.randomUUID();

/** Step 1: route, then detect identifiers (on-device + patterns) for review. */
export async function prepare(text: string, task: Task, ctx: Context, models: Models, onStage: OnStage = () => {}): Promise<Prepared> {
  const plan = route({ task, text, device: ctx.device, online: ctx.online, policy: ctx.policy, override: ctx.override });
  onStage('route', 'done', plan.reasons[0]);
  const timings: Record<string, number> = {};
  if (plan.detect === 'skip') {
    onStage('detect', 'skipped', 'Not needed: nothing will leave this device');
    return { task, text, plan, entities: [], usedNano: false, timings };
  }
  onStage('detect', 'active');
  const t0 = now();
  const useNano = plan.detect === 'nano+pattern' ? models.detect : null;
  const res = await detectAll(text, useNano, {
    chunkChars: ctx.policy.detectorChunkChars,
    enabled: ctx.policy.enabledEntityTypes,
    onProgress: (i, n) => n > 1 && i < n && onStage('detect', 'active', `Scanning chunk ${i + 1}/${n} on this device`),
  });
  timings.detect = now() - t0;
  onStage('detect', 'done', res.usedNano ? 'Gemini Nano + patterns, on this device' : 'Patterns only (Lite shield)');
  return { task, text, plan, entities: res.entities, usedNano: res.usedNano, nanoError: res.nanoError, timings };
}

/** What would leave the device, computed locally for the review screen. */
export function previewRedaction(prepared: Pick<Prepared, 'task' | 'text'>, entities: Entity[]) {
  const vault = assignPlaceholders(entities);
  const redactedInput = redact(prepared.text, entities, vault);
  const prompt = buildPrompt(prepared.task, redactedInput);
  return { vault, redactedInput, prompt };
}

/** Optional second on-device pass over the REDACTED text; returns suspected leftovers. */
export async function secondPass(redactedInput: string, detect: GenerateFn | null): Promise<string[]> {
  if (!detect) return [];
  try {
    const found = await detectWithNano(redactedInput, detect, { enabled: ['PERSON', 'PLACE', 'ORG'] });
    const ph = new Set(placeholdersIn(redactedInput));
    return [...new Set(found.map((e) => e.text))].filter((t) => !ph.has(t) && !/^\[.*\]$/.test(t));
  } catch {
    return [];
  }
}

function formatOutput(task: Task, text: string, vault: VaultEntry[] | null): string {
  if (task.output !== 'json') return vault ? rehydrate(text, vault).text : text;
  try {
    const parsed = JSON.parse(text);
    return JSON.stringify(vault ? rehydrateJson(parsed, vault) : parsed, null, 2);
  } catch {
    return vault ? rehydrate(text, vault).text : text;
  }
}

export class BlockedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BlockedError';
  }
}

/** Step 2: generate along the planned path and restore identifiers locally. */
export async function execute(prepared: Prepared, entities: Entity[], models: Models, onStage: OnStage = () => {}): Promise<{ result: RunResult; vault: VaultEntry[] }> {
  const { task, text, plan } = prepared;
  const timings = { ...prepared.timings };
  const docId = newDocId();

  if (plan.generate === 'blocked' || plan.generate === 'queued') throw new BlockedError(plan.reasons[0]);

  if (plan.generate === 'device_raw') {
    onStage('generate', 'active', 'Gemini Nano is writing on this device');
    const t0 = now();
    const res = await models.local(buildPrompt(task, text), task);
    timings.generate = now() - t0;
    // Defense in depth: the ONLY_ON_DEVICE instance must never report cloud.
    if (res.source !== 'on_device') throw new Error('Raw-text generation reported a non-device source; result discarded.');
    onStage('generate', 'done', 'Ran on this device');
    onStage('restore', 'skipped', 'Nothing to restore: no placeholders were used');
    return {
      vault: [],
      result: { docId, task: task.id, finalText: formatOutput(task, res.text, null), detectSource: 'skipped', generateSource: 'on_device', entityCounts: {}, timings },
    };
  }

  const { vault, redactedInput, prompt } = previewRedaction(prepared, entities);
  return generateRedacted({ docId, task, prompt, redactedInput, vault, usedNano: prepared.usedNano, timings }, models, onStage);
}

/** cloud_redacted path (also used by the offline queue): guard → PREFER_IN_CLOUD → restore locally. */
export async function generateRedacted(
  job: { docId: string; task: Task; prompt: string; redactedInput: string; vault: VaultEntry[]; usedNano: boolean; timings?: Record<string, number> },
  models: Models,
  onStage: OnStage = () => {},
): Promise<{ result: RunResult; vault: VaultEntry[] }> {
  const { docId, task, prompt, redactedInput, vault } = job;
  const timings = { ...job.timings };
  assertNoLeak(prompt, vault); // throws EgressViolation: nothing is sent
  onStage('generate', 'active', 'Sending redacted text to cloud Gemini');
  const t0 = now();
  const res = await models.cloud(prompt, task);
  timings.generate = now() - t0;
  onStage('generate', 'done', res.source === 'in_cloud' ? `Ran in cloud (${res.model ?? 'Gemini'}) on redacted text` : 'Cloud unreachable: Gemini Nano wrote it on this device from the redacted text');
  onStage('restore', 'active');
  const t1 = now();
  const integrity: Integrity = rehydrate(res.text, vault);
  const finalText = formatOutput(task, res.text, vault);
  timings.restore = now() - t1;
  onStage('restore', 'done', `${integrity.used.length} placeholder(s) restored on this device${integrity.unknown.length ? `, ${integrity.unknown.length} unknown` : ''}`);
  return {
    vault,
    result: {
      docId,
      task: task.id,
      finalText,
      redactedInput,
      redactedOutput: res.text,
      payload: prompt,
      detectSource: job.usedNano ? 'on_device' : 'pattern',
      generateSource: res.source,
      model: res.model,
      integrity: { used: integrity.used, unknown: integrity.unknown, missing: integrity.missing },
      entityCounts: countByType(vault),
      timings,
    },
  };
}
