export type EntityType = 'PERSON' | 'PLACE' | 'ORG' | 'DATE' | 'PHONE' | 'EMAIL' | 'ID' | 'URL';
export const ENTITY_TYPES: EntityType[] = ['PERSON', 'PLACE', 'ORG', 'DATE', 'PHONE', 'EMAIL', 'ID', 'URL'];

export type EntitySource = 'pattern' | 'nano' | 'manual';

export interface Entity {
  id: string;
  text: string;
  type: EntityType;
  start: number;
  end: number;
  source: EntitySource;
  enabled: boolean;
}

export interface VaultEntry {
  placeholder: string; // e.g. [PERSON_1]
  original: string; // e.g. Rahul Deshpande
  type: EntityType;
  /** Unambiguous name parts ("Rahul") that are redacted to the same placeholder. */
  aliases: string[];
}

export type DeviceStatus = 'unsupported' | 'unavailable' | 'downloadable' | 'downloading' | 'available';

export interface Policy {
  cloudModelName: string;
  onDeviceMaxInputTokens: number;
  requireReviewWithoutDevice: boolean;
  detectorChunkChars: number;
  enabledEntityTypes: EntityType[];
  version: string;
}

export type TaskId = 'patient_summary' | 'med_list' | 'referral_letter' | 'soap_note';

export interface Task {
  id: TaskId;
  label: string;
  short: string;
  weight: 'light' | 'heavy';
  instruction: string;
  output: 'text' | 'json';
  jsonSchema?: Record<string, unknown>;
}

export type DetectPlan = 'skip' | 'pattern' | 'nano+pattern';
export type GeneratePlan = 'device_raw' | 'cloud_redacted' | 'queued' | 'blocked';

export interface RouteInput {
  task: Task;
  text: string;
  device: DeviceStatus;
  online: boolean;
  policy: Policy;
  override?: 'keep_on_device';
}

export interface RoutePlan {
  detect: DetectPlan;
  generate: GeneratePlan;
  requireManualReview: boolean;
  reasons: string[];
}

export type Source = 'on_device' | 'in_cloud';

export interface Integrity {
  used: string[];
  unknown: string[];
  missing: string[];
}

export interface RunResult {
  docId: string;
  task: TaskId;
  finalText: string;
  redactedInput?: string;
  redactedOutput?: string;
  /** Exact prompt string handed to the SDK for the cloud-capable call. */
  payload?: string;
  detectSource: 'on_device' | 'pattern' | 'skipped';
  generateSource: Source;
  model?: string;
  integrity?: Integrity;
  entityCounts: Partial<Record<EntityType, number>>;
  timings: Record<string, number>;
}
