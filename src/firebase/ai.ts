import {
  AIError,
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
  InferenceMode,
  InferenceSource,
  type GenerativeModel,
  type LanguageModelMessage,
} from 'firebase/ai';
import { DETECTOR_SYSTEM, ENTITY_SCHEMA, type GenerateFn } from '../core/detector';
import type { GenResult, Models } from '../core/pipeline';
import type { DeviceStatus, Source, Task } from '../core/types';
import { app } from './app';
import './appCheck'; // App Check must be initialised before the first AI Logic call.
import { log } from '../lib/log';

/**
 * Firebase AI Logic, hybrid inference. ONE rule drives every choice below:
 *   raw text (real identifiers)  → InferenceMode.ONLY_ON_DEVICE
 *   redacted text (placeholders) → InferenceMode.PREFER_IN_CLOUD
 * PREFER_ON_DEVICE is never used: it silently falls back to the cloud when
 * Gemini Nano is unavailable, which would ship raw patient data off-device.
 */
export const ai = getAI(app, { backend: new GoogleAIBackend() });

const TEXT_EN = {
  expectedInputs: [{ type: 'text' as const, languages: ['en'] }],
  expectedOutputs: [{ type: 'text' as const, languages: ['en'] }],
};
const sys = (value: string): LanguageModelMessage[] => [{ role: 'system', content: [{ type: 'text', value }] }];

export const CLOUD_WRITER_SYSTEM = `You are a clinical documentation assistant for a clinician.
The input has been de-identified: tokens like [PERSON_1], [PLACE_2], [ORG_1], [DATE_1], [PHONE_1], [ID_1] stand for real values that you will never see.
Preserve every such token exactly as written, including the square brackets, wherever that entity is referenced. Never invent new tokens, names, or identifiers. Never guess the real values. Do not add clinical facts that are not in the input.
Output plain text without markdown headings symbols like # or ** (or the requested JSON).`;

export const LOCAL_WRITER_SYSTEM = `You are a clinical documentation assistant for a clinician. Do not add clinical facts that are not in the input. Be concise. Output plain text without markdown symbols like # or ** (or the requested JSON).`;

// ---- model instances (config is fixed per instance, so cache them) ----

let detector: GenerativeModel | null = null;
const localWriters = new Map<string, GenerativeModel>();
const cloudWriters = new Map<string, GenerativeModel>();

/** RAW TEXT → ONLY_ON_DEVICE. Structured output constrained by JSON schema. */
export function getDetector(): GenerativeModel {
  detector ??= getGenerativeModel(ai, {
    mode: InferenceMode.ONLY_ON_DEVICE,
    onDeviceParams: {
      createOptions: { ...TEXT_EN, initialPrompts: sys(DETECTOR_SYSTEM) },
      promptOptions: { responseConstraint: ENTITY_SCHEMA },
    },
  });
  return detector;
}

/** RAW TEXT → ONLY_ON_DEVICE. */
export function getLocalWriter(jsonSchema?: object): GenerativeModel {
  const key = jsonSchema ? JSON.stringify(jsonSchema) : 'text';
  let m = localWriters.get(key);
  if (!m) {
    m = getGenerativeModel(ai, {
      mode: InferenceMode.ONLY_ON_DEVICE,
      onDeviceParams: {
        createOptions: { ...TEXT_EN, initialPrompts: sys(LOCAL_WRITER_SYSTEM) },
        ...(jsonSchema ? { promptOptions: { responseConstraint: jsonSchema } } : {}),
      },
    });
    localWriters.set(key, m);
  }
  return m;
}

/** REDACTED TEXT → PREFER_IN_CLOUD. Offline, the SDK falls back to Gemini Nano: harmless, the text is already redacted. */
export function getCloudWriter(modelName: string, jsonSchema?: object): GenerativeModel {
  const key = modelName + '|' + (jsonSchema ? JSON.stringify(jsonSchema) : 'text');
  let m = cloudWriters.get(key);
  if (!m) {
    m = getGenerativeModel(ai, {
      mode: InferenceMode.PREFER_IN_CLOUD,
      inCloudParams: {
        model: modelName, // from Remote Config
        systemInstruction: CLOUD_WRITER_SYSTEM,
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 2048,
          ...(jsonSchema ? { responseMimeType: 'application/json', responseJsonSchema: jsonSchema as Record<string, unknown> } : {}),
        },
      },
      onDeviceParams: {
        createOptions: { ...TEXT_EN, initialPrompts: sys(CLOUD_WRITER_SYSTEM) },
        ...(jsonSchema ? { promptOptions: { responseConstraint: jsonSchema } } : {}),
      },
    });
    cloudWriters.set(key, m);
  }
  return m;
}

const sourceOf = (s: string | undefined): Source => (s === InferenceSource.IN_CLOUD ? 'in_cloud' : 'on_device');

async function call(model: GenerativeModel, prompt: string): Promise<{ text: string; source: Source }> {
  const res = await model.generateContent(prompt);
  // Provenance comes from the SDK, never from our intent.
  return { text: res.response.text(), source: sourceOf(res.response.inferenceSource) };
}

const transient = (e: unknown) => {
  if (!(e instanceof AIError)) return false;
  const status = (e.customErrorData as { status?: number } | undefined)?.status;
  return status === 429 || status === 500 || status === 503 || /high demand|overloaded|unavailable/i.test(e.message);
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The three roles used by the pipeline, bound to real AI Logic instances. */
export function realModels(cloudModelName: string, deviceReady: boolean): Models {
  const detect: GenerateFn | null = deviceReady
    ? async (prompt) => {
        const t0 = performance.now();
        const r = await call(getDetector(), prompt);
        log('ai.detect', { source: r.source, ms: Math.round(performance.now() - t0) });
        return r;
      }
    : null;
  return {
    detect,
    local: async (prompt: string, task: Task): Promise<GenResult> => {
      const t0 = performance.now();
      const r = await call(getLocalWriter(task.output === 'json' ? task.jsonSchema : undefined), prompt);
      log('ai.local', { task: task.id, source: r.source, ms: Math.round(performance.now() - t0) });
      return r;
    },
    cloud: async (prompt: string, task: Task): Promise<GenResult> => {
      const model = getCloudWriter(cloudModelName, task.output === 'json' ? task.jsonSchema : undefined);
      for (let attempt = 0; ; attempt++) {
        const t0 = performance.now();
        try {
          const r = await call(model, prompt);
          log('ai.cloud', { task: task.id, model: cloudModelName, source: r.source, ms: Math.round(performance.now() - t0) });
          return { ...r, model: r.source === 'in_cloud' ? cloudModelName : 'gemini-nano' };
        } catch (e) {
          log('ai.cloud.error', { attempt, error: String(e) });
          if (attempt >= 3 || !transient(e)) throw e;
          await sleep(1000 * 2 ** attempt); // 1s, 2s, 4s
        }
      }
    },
  };
}

// ---- on-device model status & enablement ----

export async function getDeviceStatus(): Promise<DeviceStatus> {
  if (typeof self === 'undefined' || !('LanguageModel' in self)) return 'unsupported';
  try {
    return (await LanguageModel.availability(TEXT_EN)) as DeviceStatus;
  } catch {
    return 'unavailable';
  }
}

/**
 * Must be called from a user gesture. One Chrome-managed download serves every
 * instance (verified in @firebase/ai ChromeAdapterImpl: the adapter only calls
 * LanguageModel.create(), and Chrome owns the model), but each instance tracks
 * its own readiness, so we initialise all on-device-capable instances.
 */
export async function enableShield(onProgress: (p: number) => void): Promise<void> {
  log('shield.enable');
  await getDetector().initializeDeviceModel(onProgress);
  await Promise.all([getLocalWriter().initializeDeviceModel(), getCloudWriter('gemini-3.5-flash-lite').initializeDeviceModel()]);
  log('shield.ready');
}

export const describeAIError = (e: unknown): string => {
  if (e instanceof AIError) {
    if (e.code === 'api-not-enabled' || e.code === 'unsupported') return 'The on-device model is not available in this browser.';
    if (transient(e)) return 'Cloud Gemini is busy right now. Please retry in a moment.';
    if (/app.?check|attestation|401|403/i.test(e.message)) return 'App verification failed. Reload the page and try again.';
    return 'The AI request failed: ' + e.message.replace(/^AI: /, '').slice(0, 200);
  }
  return e instanceof Error ? e.message : String(e);
};
