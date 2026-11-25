import { useCallback, useEffect, useMemo, useState } from 'react';
import { EgressViolation, assertNoLeak } from '../core/guard';
import { mergeEntities } from '../core/merge';
import { detectPatterns, newId } from '../core/patterns';
import { normalize } from '../core/placeholders';
import { BlockedError, execute, prepare, previewRedaction, secondPass, type Prepared, type Stage, type StageStatus } from '../core/pipeline';
import { taskById } from '../core/tasks';
import type { Entity, EntityType, RunResult, TaskId, VaultEntry } from '../core/types';
import { saveLocal } from '../core/vault';
import { log } from '../lib/log';
import { useApp } from '../state';

export type Phase = 'edit' | 'preparing' | 'review' | 'running' | 'done';
export interface StageState {
  status: StageStatus;
  detail?: string;
}
export interface RunError {
  kind: 'violation' | 'blocked' | 'ai' | 'review';
  message: string;
  found?: string[];
}

const STAGES: Stage[] = ['detect', 'review', 'route', 'generate', 'restore', 'log'];
const freshStages = () => Object.fromEntries(STAGES.map((s) => [s, { status: 'idle' }])) as Record<Stage, StageState>;
const ai = () => import('../firebase/ai');
const db = () => import('../firebase/db');

export function usePipeline() {
  const app = useApp();
  const { device, online, policy, toast } = app;
  const [text, setTextRaw] = useState('');
  const [taskId, setTaskId] = useState<TaskId>('referral_letter');
  const [keepOnDevice, setKeepOnDevice] = useState(false);
  const [phase, setPhase] = useState<Phase>('edit');
  const [prepared, setPrepared] = useState<Prepared | null>(null);
  const [entities, setEntities] = useState<Entity[]>([]);
  const [stages, setStages] = useState(freshStages);
  const [result, setResult] = useState<RunResult | null>(null);
  const [vault, setVault] = useState<VaultEntry[]>([]);
  const [error, setError] = useState<RunError | null>(null);
  const [reviewed, setReviewed] = useState(false);
  const [suspects, setSuspects] = useState<string[]>([]);
  const [persisted, setPersisted] = useState<'idle' | 'saving' | 'saved' | 'queued' | 'error'>('idle');
  const busy = phase === 'preparing' || phase === 'running';
  const task = taskById(taskId);
  const deviceStatus = device === 'checking' ? 'unavailable' : device;

  // Live pattern highlights while typing (instant, local, no model).
  const [live, setLive] = useState<Entity[]>([]);
  useEffect(() => {
    const t = setTimeout(() => setLive(mergeEntities(detectPatterns(text, policy.enabledEntityTypes))), 120);
    return () => clearTimeout(t);
  }, [text, policy.enabledEntityTypes]);

  const onStage = useCallback((stage: Stage, status: StageStatus, detail?: string) => {
    setStages((s) => ({ ...s, [stage]: { status, detail } }));
  }, []);

  const reset = useCallback(() => {
    setPhase('edit');
    setPrepared(null);
    setEntities([]);
    setStages(freshStages());
    setResult(null);
    setVault([]);
    setError(null);
    setReviewed(false);
    setSuspects([]);
    setPersisted('idle');
  }, []);

  const setText = useCallback(
    (t: string) => {
      setTextRaw(t);
      if (phase !== 'edit') reset();
    },
    [phase, reset],
  );

  const models = useCallback(async () => (await ai()).realModels(policy.cloudModelName, deviceStatus === 'available'), [policy.cloudModelName, deviceStatus]);

  const persist = useCallback(
    async (r: RunResult, v: VaultEntry[]) => {
      onStage('log', 'active');
      await saveLocal({ docId: r.docId, vault: v, finalText: r.finalText, createdAt: Date.now() });
      setPersisted('saving');
      const { recordRun } = await db();
      const write = recordRun(r, v, policy.version);
      if (!navigator.onLine) {
        setPersisted('queued');
        onStage('log', 'done', 'Saved locally; Firestore will sync when online');
      }
      write
        .then(() => {
          setPersisted('saved');
          onStage('log', 'done', r.generateSource === 'in_cloud' ? 'Ledger receipt + redacted copy saved to Firestore' : 'No egress: nothing to log. Output kept on this device');
        })
        .catch((e) => {
          log('db.error', String(e));
          setPersisted('error');
          onStage('log', 'error', e instanceof EgressViolation ? 'Blocked by egress guard' : 'Could not save to Firestore (output kept locally)');
        });
    },
    [onStage, policy.version],
  );

  const runExecute = useCallback(
    async (prep: Prepared, ents: Entity[]) => {
      setPhase('running');
      setError(null);
      try {
        if (prep.plan.generate === 'cloud_redacted') onStage('review', 'done', `${ents.filter((e) => e.enabled).length} identifier occurrence(s) will stay on this device`);
        const { result: r, vault: v } = await execute(prep, ents, await models(), onStage);
        setResult(r);
        setVault(v);
        setPhase('done');
        await persist(r, v);
        if (r.generateSource === 'on_device' && prep.plan.generate === 'cloud_redacted')
          toast('Cloud was unreachable, so Gemini Nano wrote this on-device from the redacted text.', 'device');
      } catch (e) {
        setPhase(prep.plan.generate === 'cloud_redacted' ? 'review' : 'edit');
        if (e instanceof EgressViolation) {
          setError({ kind: 'violation', message: 'Egress guard stopped the request: identifiers were still present. Nothing was sent.', found: e.found });
          onStage('generate', 'error', 'Blocked by egress guard');
        } else if (e instanceof BlockedError) {
          setError({ kind: 'blocked', message: e.message });
          onStage('generate', 'error', e.message);
        } else {
          const { describeAIError } = await ai();
          const message = describeAIError(e);
          setError({ kind: 'ai', message });
          onStage('generate', 'error', message);
        }
        log('run.error', String(e));
      }
    },
    [models, onStage, persist, toast],
  );

  /** Primary action: scan (then review) or run directly when nothing leaves the device. */
  const start = useCallback(async () => {
    if (!text.trim() || busy) return;
    reset();
    setPhase('preparing');
    try {
      const prep = await prepare(text, task, { device: deviceStatus, online, policy, override: keepOnDevice ? 'keep_on_device' : undefined }, await models(), onStage);
      setPrepared(prep);
      setEntities(prep.entities);
      if (prep.nanoError) toast('On-device detection failed, so pattern detection was used. Review carefully.', 'review');
      if (prep.plan.generate === 'blocked') {
        onStage('generate', 'error', prep.plan.reasons[0]);
        setError({ kind: 'blocked', message: prep.plan.reasons[0] });
        setPhase('edit');
        return;
      }
      if (prep.plan.generate === 'device_raw') {
        onStage('review', 'skipped', 'Nothing leaves this device, so there is nothing to redact');
        await runExecute(prep, []);
        return;
      }
      onStage('review', 'active', prep.plan.requireManualReview ? 'Lite shield: check the highlights and confirm' : 'Check the highlights, then send');
      setPhase('review');
    } catch (e) {
      setPhase('edit');
      setError({ kind: 'ai', message: e instanceof Error ? e.message : String(e) });
    }
  }, [text, busy, reset, task, deviceStatus, online, policy, keepOnDevice, models, onStage, toast, runExecute]);

  const preview = useMemo(() => (prepared && phase !== 'edit' && prepared.plan.generate !== 'device_raw' ? previewRedaction(prepared, entities) : null), [prepared, entities, phase]);

  /** Confirm and send the redacted payload (or queue it when offline). */
  const send = useCallback(
    async (opts: { ignoreSuspects?: boolean } = {}) => {
      if (!prepared || busy) return;
      if (prepared.plan.requireManualReview && !reviewed) {
        setError({ kind: 'review', message: 'Lite shield: tick "I reviewed the highlighted text" before sending to the cloud.' });
        return;
      }
      if (prepared.plan.generate === 'queued' || !online) {
        const p = previewRedaction(prepared, entities);
        try {
          assertNoLeak(p.prompt, p.vault);
        } catch (e) {
          setError({ kind: 'violation', message: 'Egress guard: identifiers still present.', found: (e as EgressViolation).found });
          return;
        }
        await (await import('../queue')).enqueue({ task: prepared.task.id, prompt: p.prompt, redactedInput: p.redactedInput, vault: p.vault, usedNano: prepared.usedNano });
        onStage('review', 'done', 'Redacted on this device');
        onStage('generate', 'idle', 'Queued: runs automatically when you are back online');
        toast('Queued. The redacted request will run when you are back online.', 'review');
        reset();
        return;
      }
      if (!opts.ignoreSuspects && prepared.usedNano && deviceStatus === 'available' && preview) {
        setPhase('running');
        onStage('review', 'active', 'Second pass: Gemini Nano re-reads the redacted text');
        const found = await secondPass(preview.redactedInput, (await models()).detect);
        if (found.length) {
          setSuspects(found);
          setPhase('review');
          onStage('review', 'active', `${found.length} possible identifier(s) survived redaction`);
          return;
        }
      }
      setSuspects([]);
      await runExecute(prepared, entities);
    },
    [prepared, busy, reviewed, online, entities, onStage, toast, reset, deviceStatus, preview, models, runExecute],
  );

  // ---- review editing ----
  const toggleValue = useCallback((value: string) => {
    setEntities((es) => {
      const k = normalize(value);
      const target = !es.find((e) => normalize(e.text) === k)?.enabled;
      return es.map((e) => (normalize(e.text) === k ? { ...e, enabled: target } : e));
    });
  }, []);

  const addManual = useCallback(
    (start: number, end: number, type: EntityType) => {
      if (!prepared) return;
      const raw = prepared.text.slice(start, end);
      const trimmedStart = start + (raw.length - raw.trimStart().length);
      const value = raw.trim();
      if (value.length < 2) return;
      // Apply to all occurrences of the selected text.
      const re = new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
      const added: Entity[] = [];
      for (const m of prepared.text.matchAll(re))
        added.push({ id: newId('m'), text: m[0], type, start: m.index!, end: m.index! + m[0].length, source: 'manual', enabled: true });
      if (!added.length) added.push({ id: newId('m'), text: value, type, start: trimmedStart, end: trimmedStart + value.length, source: 'manual', enabled: true });
      setEntities((es) => mergeEntities(es, added));
      setSuspects((s) => s.filter((x) => normalize(x) !== normalize(value)));
      log('review.manual', { type, occurrences: added.length });
    },
    [prepared],
  );

  const redactSuspects = useCallback(() => {
    if (!prepared) return;
    for (const s of suspects) {
      const i = prepared.text.indexOf(s);
      if (i >= 0) addManual(i, i + s.length, 'PERSON');
    }
    setSuspects([]);
  }, [prepared, suspects, addManual]);

  return {
    text, setText, taskId, setTaskId: (t: TaskId) => { setTaskId(t); if (phase !== 'edit') reset(); },
    keepOnDevice, setKeepOnDevice, phase, busy, prepared, entities, live, stages, result, vault, error, setError,
    reviewed, setReviewed, suspects, redactSuspects, persisted, preview, task,
    start, send, reset, backToEdit: reset, toggleValue, addManual,
  };
}
export type PipelineApi = ReturnType<typeof usePipeline>;
