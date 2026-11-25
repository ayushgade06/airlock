import { fetchAndActivate, getAll, getRemoteConfig, onConfigUpdate, activate } from 'firebase/remote-config';
import { ENTITY_TYPES, type EntityType, type Policy } from '../core/types';
import { app } from './app';

import { DEFAULTS } from '../lib/policyDefaults';
export { DEFAULTS };

const rc = getRemoteConfig(app);
rc.settings.minimumFetchIntervalMillis = import.meta.env.DEV ? 0 : 60_000;
rc.defaultConfig = DEFAULTS;

function hash(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

export function readPolicy(): Policy {
  const all = getAll(rc);
  let types: EntityType[] = ENTITY_TYPES;
  try {
    const parsed = JSON.parse(all.enabled_entity_types?.asString() ?? '');
    if (Array.isArray(parsed)) types = parsed.filter((t): t is EntityType => ENTITY_TYPES.includes(t));
  } catch {
    /* keep defaults */
  }
  const policy = {
    cloudModelName: all.cloud_model_name?.asString() || DEFAULTS.cloud_model_name,
    onDeviceMaxInputTokens: all.ondevice_max_input_tokens?.asNumber() || DEFAULTS.ondevice_max_input_tokens,
    requireReviewWithoutDevice: all.require_review_without_device?.asBoolean() ?? true,
    detectorChunkChars: all.detector_chunk_chars?.asNumber() || DEFAULTS.detector_chunk_chars,
    enabledEntityTypes: types,
  };
  const source = all.cloud_model_name?.getSource() ?? 'default';
  return { ...policy, version: `${source === 'remote' ? 'rc' : 'default'}-${hash(JSON.stringify(policy))}` };
}

/** Fetch on boot; then listen for real-time template changes (published in the console). */
export async function loadPolicy(onChange: (p: Policy) => void): Promise<Policy> {
  try {
    await fetchAndActivate(rc);
  } catch (e) {
    console.warn('[airlock] Remote Config fetch failed; using defaults', e);
  }
  try {
    onConfigUpdate(rc, {
      next: async () => {
        await activate(rc);
        onChange(readPolicy());
      },
      error: (e) => console.debug('[airlock] RC realtime unavailable', e.code),
      complete: () => {},
    });
  } catch {
    /* realtime is optional */
  }
  return readPolicy();
}
