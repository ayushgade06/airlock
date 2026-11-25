# Architecture

Airlock is a client-only PWA. Firebase provides attestation (App Check), identity (anonymous Auth), storage (Firestore), configuration (Remote Config), hosting, and model access (AI Logic). There is no custom server.

## Layers

```
src/
  core/         pure TypeScript, no Firebase imports, fully unit-tested
    patterns     deterministic detection (regex)
    detector     Gemini Nano detection: chunk → JSON-constrained prompt → verbatim validation → locate
    merge        overlap resolution (longest span wins; manual > pattern > nano)
    placeholders stable [TYPE_n] assignment, alias expansion for name parts
    redact       span + all-occurrence replacement
    guard        egress invariant (assertNoLeak / findLeaks)
    rehydrate    placeholder → original, tolerant to model variants; JSON-aware
    router       where may this task run? (pure, with human-readable reasons)
    pipeline     prepare() → review → execute() / generateRedacted(); models injected
    ledger       RunResult → ledger receipt / Firestore document (redacted only)
    metrics      eval recall / precision / leak rate
    vault        IndexedDB + AES-GCM (non-extractable WebCrypto key)
  firebase/     SDK bindings: app, appCheck, auth, ai, remoteConfig, db
  hooks/        usePipeline: UI state machine over core/pipeline
  queue.ts      offline queue (redacted prompts; vault stays encrypted locally)
  pages/ ui/    React views
```

`core/pipeline.ts` takes a `Models` object with three functions (`detect`, `local`, `cloud`). In production these are bound to real AI Logic instances (`firebase/ai.ts: realModels`); in tests they are `vi.fn` spies. This is how the integration test proves that the cloud function never receives an identifier.

## Data classes and where they may go

| Data | Contains identifiers? | May be sent to | Stored |
|---|---|---|---|
| Raw note | yes | `ONLY_ON_DEVICE` models only | never persisted |
| Vault (`[PERSON_1]` ↔ name) | yes | nowhere | IndexedDB, AES-GCM encrypted |
| Redacted prompt | no (guard-verified) | `PREFER_IN_CLOUD` model, Firestore ledger | Firestore |
| Redacted model output | no | Firestore | Firestore |
| Final (rehydrated) output | yes | nowhere | IndexedDB (encrypted) |
| On-device raw output | yes | nowhere | IndexedDB (encrypted); Firestore keeps a text-free stub |

## Run sequence (heavy task, online)

1. `route()` returns `cloud_redacted`. Detection is `nano+pattern` if Nano is available, otherwise `pattern` with a mandatory review.
2. `detectAll()`: patterns, plus Nano per chunk (sequentially), validated and merged.
3. The user reviews: toggles values, adds manual redactions, and sees `previewRedaction()`, which is the exact outbound prompt.
4. Optional `secondPass()`: Nano re-reads the redacted text. Suspected leftovers prompt the user.
5. `generateRedacted()`: `assertNoLeak(prompt, vault)`, then `generateContent` on the `PREFER_IN_CLOUD` instance, then `rehydrate()`.
6. `saveLocal()` (encrypted) and `recordRun()`. `recordRun` runs the guard again on every Firestore field. A ledger receipt is written only if `inferenceSource === 'in_cloud'`.

## Failure behaviour

| Condition | Behaviour |
|---|---|
| No `LanguageModel` / `unavailable` | Lite shield: patterns + mandatory review before cloud |
| `downloadable` | "Enable on-device shield" → `initializeDeviceModel()` on a user gesture, with progress |
| Nano throws during detection | Pattern-only result + toast; never blocks |
| Cloud 429/500/503 without Nano | Retry with 1 s / 2 s / 4 s backoff, then an actionable error |
| Cloud error with Nano | SDK falls back to Nano on redacted text; the UI labels it on-device; no ledger receipt |
| Offline, no Nano | Blocked; input preserved |
| Offline, Nano, too long | Redact now, queue, run when back online |
| Guard violation | Hard block; offending values are listed locally only |
| Unknown placeholder in output | Amber warning, left visible in the text |
