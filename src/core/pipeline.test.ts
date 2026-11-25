import { describe, expect, it, vi } from 'vitest';
import { SAMPLES } from '../samples';
import { EgressViolation, findLeaks } from './guard';
import { toDocument, toLedgerEvent } from './ledger';
import { BlockedError, execute, prepare, type GenResult, type Models } from './pipeline';
import { taskById } from './tasks';
import type { Policy } from './types';
import { redact } from './redact';

vi.mock('./redact', async (importOriginal) => {
  const mod = await importOriginal<typeof import('./redact')>();
  return { ...mod, redact: vi.fn(mod.redact) };
});

const policy: Policy = {
  cloudModelName: 'gemini-test',
  onDeviceMaxInputTokens: 5000,
  requireReviewWithoutDevice: true,
  detectorChunkChars: 4800,
  enabledEntityTypes: ['PERSON', 'PLACE', 'ORG', 'DATE', 'PHONE', 'EMAIL', 'ID', 'URL'],
  version: 'v-test',
};
const sample = SAMPLES[0];
const nanoEntities = JSON.stringify({
  entities: [
    { text: 'Rahul Deshpande', type: 'PERSON' },
    { text: 'Kothrud', type: 'PLACE' },
    { text: 'Swiftbite', type: 'ORG' },
    { text: 'Kulkarni Physio Clinic', type: 'ORG' },
    { text: 'Anand Joshi', type: 'PERSON' },
    { text: 'Sahyadri Hospital', type: 'ORG' },
    { text: 'Sunita Deshpande', type: 'PERSON' },
    { text: 'Pune', type: 'PLACE' },
  ],
});

function mocks(cloudSource: 'in_cloud' | 'on_device' = 'in_cloud') {
  const cloud = vi.fn(async (prompt: string) => ({
    // Echo the placeholders back like a well-behaved model.
    text: `Dear Dr. [PERSON_4],\nRe: [PERSON_1] ... ${(prompt.match(/\[[A-Z]+_\d+\]/g) ?? []).join(' ')}`,
    source: cloudSource,
    model: 'gemini-test',
  }));
  const local = vi.fn(async (): Promise<GenResult> => ({ text: 'Summary written on device', source: 'on_device' }));
  const detect = vi.fn(async () => ({ text: nanoEntities, source: 'on_device' }));
  return { models: { cloud, local, detect } satisfies Models, cloud, local, detect };
}

describe('pipeline integration (mocked AI Logic models)', () => {
  it('heavy task: the cloud model never receives any identifier', async () => {
    const { models, cloud } = mocks();
    const task = taskById('referral_letter');
    const prep = await prepare(sample.text, task, { device: 'available', online: true, policy }, models);
    expect(prep.plan.generate).toBe('cloud_redacted');
    expect(prep.usedNano).toBe(true);
    const { result, vault } = await execute(prep, prep.entities, models);
    expect(cloud).toHaveBeenCalledTimes(1);
    const sent = cloud.mock.calls[0][0];
    for (const v of vault) for (const value of [v.original, ...v.aliases]) expect(sent.toLowerCase()).not.toContain(value.toLowerCase());
    expect(findLeaks(sent, vault)).toEqual([]);
    for (const secret of ['Rahul', 'Deshpande', '98201', 'PN-448812', 'Kothrud', 'Sahyadri', '411038', '9822012345']) expect(sent).not.toContain(secret);
    expect(result.generateSource).toBe('in_cloud');
    expect(result.finalText).toContain('Rahul Deshpande');
    expect(result.integrity?.unknown).toEqual([]);
  });

  it('ledger event is created for cloud runs only, with identifiersSent = 0', async () => {
    const { models } = mocks();
    const prep = await prepare(sample.text, taskById('referral_letter'), { device: 'available', online: true, policy }, models);
    const { result, vault } = await execute(prep, prep.entities, models);
    const ev = toLedgerEvent(result, vault, policy.version)!;
    expect(ev.identifiersSent).toBe(0);
    expect(ev.payload).toBe(cloud_payload(result));
    expect(ev.identifiersRedacted).toBe(vault.length);
    const doc = toDocument(result);
    expect(findLeaks(JSON.stringify(doc), vault)).toEqual([]);
  });

  it('light task runs ONLY on device and never calls the cloud', async () => {
    const { models, cloud, local, detect } = mocks();
    const prep = await prepare(sample.text, taskById('patient_summary'), { device: 'available', online: true, policy }, models);
    expect(prep.plan.generate).toBe('device_raw');
    const { result } = await execute(prep, prep.entities, models);
    expect(cloud).not.toHaveBeenCalled();
    expect(detect).not.toHaveBeenCalled();
    expect(local).toHaveBeenCalledTimes(1);
    expect(result.generateSource).toBe('on_device');
    expect(toLedgerEvent(result, [], 'v')).toBeNull();
    expect(toDocument(result).redactedInput).toBe('');
  });

  it('discards a raw-text result that claims to come from the cloud', async () => {
    const { models } = mocks();
    models.local = vi.fn(async () => ({ text: 'x', source: 'in_cloud' as const }));
    const prep = await prepare(sample.text, taskById('patient_summary'), { device: 'available', online: true, policy }, models);
    await expect(execute(prep, prep.entities, models)).rejects.toThrow(/non-device/);
  });

  it('Lite shield: no Nano → pattern-only detection, review required', async () => {
    const { models, detect } = mocks();
    const prep = await prepare(sample.text, taskById('referral_letter'), { device: 'unsupported', online: true, policy }, models);
    expect(detect).not.toHaveBeenCalled();
    expect(prep.plan.requireManualReview).toBe(true);
    expect(prep.entities.length).toBeGreaterThan(3);
  });

  it('egress guard blocks the cloud call if redaction ever fails', async () => {
    const { models, cloud } = mocks();
    const prep = await prepare(sample.text, taskById('referral_letter'), { device: 'available', online: true, policy }, models);
    // Simulate a redaction bug: identifiers survive into the prompt.
    vi.mocked(redact).mockImplementationOnce((t) => t);
    await expect(execute(prep, prep.entities, models)).rejects.toBeInstanceOf(EgressViolation);
    expect(cloud).not.toHaveBeenCalled();
  });

  it('offline cloud fallback is labelled on-device and creates no ledger row', async () => {
    const { models } = mocks('on_device');
    const prep = await prepare(sample.text, taskById('soap_note'), { device: 'available', online: true, policy }, models);
    const { result, vault } = await execute(prep, prep.entities, models);
    expect(result.generateSource).toBe('on_device');
    expect(toLedgerEvent(result, vault, 'v')).toBeNull();
  });

  it('blocked plans throw BlockedError and call no model', async () => {
    const { models, cloud, local } = mocks();
    const prep = await prepare(sample.text, taskById('referral_letter'), { device: 'unavailable', online: false, policy }, models);
    await expect(execute(prep, prep.entities, models)).rejects.toBeInstanceOf(BlockedError);
    expect(cloud).not.toHaveBeenCalled();
    expect(local).not.toHaveBeenCalled();
  });
});

const cloud_payload = (r: { payload?: string }) => r.payload;
