import { ENTITY_TYPES } from '../core/types';

/** In-code defaults; Remote Config overrides them (see remoteconfig.template.json). */
export const DEFAULTS = {
  cloud_model_name: 'gemini-3.5-flash-lite',
  ondevice_max_input_tokens: 5000,
  require_review_without_device: true,
  detector_chunk_chars: 4800,
  enabled_entity_types: JSON.stringify(ENTITY_TYPES),
};
