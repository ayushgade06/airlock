# Airlock: voiceover script

**Voice:** `en-US-AvaMultilingualNeural` (edge-tts) for every line. No other voice is used. Rate +2%, closing line −4%. That is about 150 wpm (148.6 s of speech in a 2:38.6 film).
**Source of truth:** `narration.json`. Timings come from `src/timeline.json`, which `scripts/voiceover.py` generates from the engine's own word boundaries. The same phrases drive the burned-in captions and `captions/film.srt`.
`{display|spoken}` tokens show digits and SDK identifiers on screen while the voice says words, for example `{PREFER_ON_DEVICE|Prefer on device}` and `{Kothrud|Koth-rood}`.

| Time | Id | Line (as captioned) | Fact source |
|---|---|---|---|
| 0:00.8 | h1 | If you're an independent clinician, AI could write your referral letters in seconds. | README "Who it's for: independent and small-practice clinicians"; docs/submission.md Inspiration ("write a referral letter in seconds"). |
| 0:06.2 | h2 | But cloud AI needs your patient's data, and the model on your laptop is too small for the job. | README "The problem"; /how page intro text (captured `capture/how.txt`). |
| 0:12.4 | h3 | Airlock splits the work with Firebase AI Logic hybrid inference. | README intro; `src/firebase/ai.ts` (`getAI`, `InferenceMode`). |
| 0:16.7 | h4 | Gemini Nano strips the identifiers on your device. Cloud Gemini writes from placeholders. Then the real names are restored locally. | README "What it does" 1, 3, 5; /how airlock diagram (`public/shots/how.png`); `src/core/rehydrate.ts`. |
| 0:25.8 | w1 | Here's a synthetic knee referral. This laptop can't run Gemini Nano, so you're seeing the Lite shield: on-device patterns, plus a required human review. | `src/samples.ts` "Knee: ortho referral" (synthetic); PROGRESS M1 (`availability()` = unavailable); header pill "Lite shield" and "Patterns, on device" / "Needs review" in `ws2-review`; Remote Config `require_review_without_device: true`. |
| 0:35.9 | w2 | The patterns missed the suburb, Kothrud, and the employer, Swiftbite. Select each one, redact it, and it becomes a placeholder. | Live capture: neither was highlighted after the scan (`ws2-review`); both redacted with "Redact selection" (`ws3-select`, `ws3b-redacted`). |
| 0:45.5 | w3 | Before anything is sent, you see exactly what leaves the device. Placeholders only. Zero identifiers. | "What leaves this device" panel with the "0 identifiers" pill (`ws4-outbound`; `src/ui/PipelineView.tsx` `Outbound`). The wire check of the captured request (`capture/wire.txt`) found none of 16 identifier strings. |
| 0:53.6 | w4 | Cloud Gemini writes the letter from that redacted text. | `ws5-cloud`: Generate stage "Cloud Gemini · Sending redacted text to cloud Gemini"; `ws6-final`: "Cloud · gemini-3.5-flash-lite". |
| 0:57.4 | w5 | The real names come back on the laptop, underlined. And you can always open what the cloud actually saw. | `ws6-final` (`.restored` underline, "Restored on this device"); `ws7-cloudsaw` "What the cloud saw" tab. |
| 1:03.7 | l1 | Every request that really ran in the cloud leaves a receipt: the exact redacted payload, and identifiers sent, zero. | README "Log"; `ledger` shot: "Exact payload · inferenceSource in_cloud", "Identifiers sent 0". |
| 1:11.9 | l2 | Firestore rules keep the ledger append-only, and reject any receipt that says otherwise. | `firestore.rules:24-33` (`identifiersSent == 0`, `allow update, delete: if false`); PROGRESS verification log (4/4 rule rejections, live). |
| 1:17.9 | o1 | Light tasks, like a patient summary, are routed to Gemini Nano alone, even offline. That needs capable Chrome hardware, so it isn't filmed here. | `src/core/router.ts` (light + fits + ready → `device_raw`; offline + ready + fits → `device_raw`); `src/firebase/ai.ts:64` ONLY_ON_DEVICE; README hardware requirements. **Not filmed: no Nano on this machine.** |
| 1:27.8 | o2 | Offline without Nano, Airlock refuses to run. It keeps your note, and tells you why. | Live capture `offline` (Playwright `setOffline(true)`): "Unavailable offline", disabled button, note kept, router reason "You are offline and the on-device model is not ready, so nothing can run. Your text is kept." (`router.ts:17`). E2E test 3. |
| 1:34.2 | d1 | The on-device model is the bouncer, not the backup. | /how page headline; README intro. |
| 1:37.8 | d2 | PREFER_ON_DEVICE sounds private. But if Nano is missing, it silently falls back to the cloud, with the raw note. | `node_modules/@firebase/ai/dist/esm/index.esm.js` `callCloudOrDevice` (v3.1.0): the `PREFER_ON_DEVICE` case returns `inCloudCall()` when `isAvailable()` is false. Also README "The key insight". |
| 1:45.9 | d3 | So raw text only goes to ONLY_ON_DEVICE. Redacted text may PREFER_IN_CLOUD. And every badge comes from the SDK's inferenceSource. | `src/firebase/ai.ts:49, :64` (ONLY_ON_DEVICE), `:81` (PREFER_IN_CLOUD), `:106` (`res.response.inferenceSource`). |
| 1:55.5 | p1 | An egress guard re-checks every payload. Even a phone number re-formatted with a dash is blocked. | `src/core/privacy.test.ts:135-148` ("digits reformatted", `call 98201-44321` → `EgressViolation`); `src/core/guard.ts`. |
| 2:02.2 | p2 | 130 unit tests pass, and 10 end-to-end tests pass against the live app. | Re-run 2026-11-25: `capture/tests-unit.txt` ("Tests 130 passed (130)"), `capture/tests-e2e.txt` (`BASE_URL=https://airlock-clinic-7f3k.web.app`, "10 passed (53.1s)"). |
| 2:08.0 | p3 | App Check is enforced. A request without a token gets a 401. Remote Config switches the cloud model without a redeploy. | `capture/appcheck.txt`: the app's own request replayed without `X-Firebase-AppCheck` → `HTTP 401 "Firebase App Check token is invalid."`; `remoteconfig.template.json:3` `cloud_model_name`; PROGRESS "switched in Remote Config without a redeploy". |
| 2:16.5 | p5 | And the eval is honest. Patterns alone reach 58.5% recall at 100% precision, but find only 17 of 44 names. Closing that gap is Gemini Nano's job. | README Eval table (58.5% / 100% / People 17/44); live `/lab` capture (table shows 59% because it rounds, and the film labels this); the Gemini Nano column shows "—" (not measured). |
| 2:30.3 | c1 | Airlock. Cloud-grade AI. Patient identity stays on your machine. | README tagline. |

End card text (not spoken): `airlock-clinic-7f3k.web.app` · "Built with Firebase AI Logic · hybrid inference".

## Claims deliberately not made
- No Gemini Nano recall or latency numbers, and no on-device footage. Neither has been measured on this machine.
- No user counts, testimonials or adoption claims. No compliance claim: Airlock is not a HIPAA or DPDP certification, per the README.
- "Seconds" in h1 is the README's own framing for cloud drafting. It is not a benchmark.
