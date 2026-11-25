import { estTokens } from './tokens';
import type { RouteInput, RoutePlan } from './types';

/**
 * Sensitivity-aware routing. Raw text may only ever run on-device; the cloud
 * only receives redacted text. Reasons are shown to the user verbatim.
 */
export function route({ task, text, device, online, policy, override }: RouteInput): RoutePlan {
  const ready = device === 'available';
  const fits = estTokens(text) <= policy.onDeviceMaxInputTokens;

  if (!online && !ready)
    return {
      detect: 'skip',
      generate: 'blocked',
      requireManualReview: false,
      reasons: ['You are offline and the on-device model is not ready, so nothing can run. Your text is kept.'],
    };

  if (ready && fits && (task.weight === 'light' || override === 'keep_on_device'))
    return {
      detect: 'skip',
      generate: 'device_raw',
      requireManualReview: false,
      reasons: [
        override === 'keep_on_device' && task.weight === 'heavy'
          ? 'You chose to keep this on device. Gemini Nano writes it; nothing leaves this machine.'
          : 'Light task that fits Gemini Nano: it runs entirely on this device. Nothing leaves this machine.',
      ],
    };

  if (!online) {
    if (fits)
      return {
        detect: 'skip',
        generate: 'device_raw',
        requireManualReview: false,
        reasons: ['Offline: Gemini Nano writes this on-device (quality may be lower than cloud). Nothing leaves this machine.'],
      };
    return {
      detect: 'nano+pattern',
      generate: 'queued',
      requireManualReview: false,
      reasons: ['Offline and too long for the on-device model. Redact now; the cloud step runs automatically when you are back online.'],
    };
  }

  if (ready && !fits && override === 'keep_on_device')
    return {
      detect: 'skip',
      generate: 'blocked',
      requireManualReview: false,
      reasons: ['Too long for the on-device model (~' + estTokens(text) + ' tokens). Shorten the note or allow redacted cloud processing.'],
    };

  const reasons = [
    task.weight === 'heavy'
      ? 'Long-form writing goes to cloud Gemini, but only after identifiers are replaced on this device.'
      : ready
        ? 'Too long for the on-device model, so it goes to cloud Gemini after on-device redaction.'
        : 'No on-device model here, so this goes to cloud Gemini, but only after identifiers are replaced.',
  ];
  if (!ready)
    reasons.push(
      device === 'unsupported'
        ? 'This browser has no on-device model: Lite shield (pattern detection only). Review the highlights before sending.'
        : 'On-device model not ready: Lite shield (pattern detection only). Review the highlights before sending.',
    );
  return {
    detect: ready ? 'nano+pattern' : 'pattern',
    generate: 'cloud_redacted',
    requireManualReview: !ready && policy.requireReviewWithoutDevice,
    reasons,
  };
}
