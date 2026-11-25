import { describe, expect, it } from 'vitest';
import { route } from './router';
import { taskById } from './tasks';
import type { DeviceStatus, Policy, RouteInput } from './types';

const policy: Policy = {
  cloudModelName: 'm',
  onDeviceMaxInputTokens: 100,
  requireReviewWithoutDevice: true,
  detectorChunkChars: 4800,
  enabledEntityTypes: ['PERSON'],
  version: 't',
};
const short = 'x'.repeat(100); // 25 tokens
const long = 'x'.repeat(1000); // 250 tokens
const light = taskById('patient_summary');
const heavy = taskById('referral_letter');
const r = (p: Partial<RouteInput>) => route({ task: light, text: short, device: 'available', online: true, policy, ...p });

describe('router', () => {
  it.each<[string, Partial<RouteInput>, string, string, boolean]>([
    ['offline, no device', { online: false, device: 'unavailable' }, 'skip', 'blocked', false],
    ['offline, unsupported', { online: false, device: 'unsupported' }, 'skip', 'blocked', false],
    ['offline, downloading', { online: false, device: 'downloading' }, 'skip', 'blocked', false],
    ['light + fits + device', {}, 'skip', 'device_raw', false],
    ['light + too long + device', { text: long }, 'nano+pattern', 'cloud_redacted', false],
    ['heavy + device online', { task: heavy }, 'nano+pattern', 'cloud_redacted', false],
    ['heavy + keep on device + fits', { task: heavy, override: 'keep_on_device' }, 'skip', 'device_raw', false],
    ['heavy + keep on device + too long', { task: heavy, override: 'keep_on_device', text: long }, 'skip', 'blocked', false],
    ['heavy offline + fits', { task: heavy, online: false }, 'skip', 'device_raw', false],
    ['heavy offline + too long', { task: heavy, online: false, text: long }, 'nano+pattern', 'queued', false],
    ['light offline + fits', { online: false }, 'skip', 'device_raw', false],
    ['light, no device (Lite)', { device: 'unavailable' }, 'pattern', 'cloud_redacted', true],
    ['heavy, unsupported browser (Lite)', { task: heavy, device: 'unsupported' }, 'pattern', 'cloud_redacted', true],
    ['heavy, downloadable', { task: heavy, device: 'downloadable' }, 'pattern', 'cloud_redacted', true],
    ['keep on device ignored without device', { task: heavy, device: 'unavailable', override: 'keep_on_device' }, 'pattern', 'cloud_redacted', true],
  ])('%s', (_name, input, detect, generate, review) => {
    const plan = r(input);
    expect(plan.detect).toBe(detect);
    expect(plan.generate).toBe(generate);
    expect(plan.requireManualReview).toBe(review);
    expect(plan.reasons.length).toBeGreaterThan(0);
  });

  it('review gate follows the Remote Config policy', () => {
    expect(r({ device: 'unavailable', policy: { ...policy, requireReviewWithoutDevice: false } }).requireManualReview).toBe(false);
  });

  it('never routes raw text to the cloud: every cloud plan detects first', () => {
    const devices: DeviceStatus[] = ['unsupported', 'unavailable', 'downloadable', 'downloading', 'available'];
    for (const device of devices)
      for (const online of [true, false])
        for (const task of [light, heavy])
          for (const text of [short, long])
            for (const override of [undefined, 'keep_on_device' as const]) {
              const plan = r({ device, online, task, text, override });
              if (plan.generate === 'cloud_redacted' || plan.generate === 'queued') expect(plan.detect).not.toBe('skip');
              if (plan.generate === 'device_raw') expect(device).toBe('available');
            }
  });
});
