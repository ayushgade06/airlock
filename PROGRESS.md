# PROGRESS

Firebase project: `airlock-clinic-7f3k` (Spark). Hosting: https://airlock-clinic-7f3k.web.app
SDK verified: `firebase@13.4.0` / `@firebase/ai@3.1.0`.

## Milestones

| # | Milestone | Status | Notes |
|---|---|---|---|
| M1 | Foundation, Firebase, security, hardware gate | ✅ | Project, web app, Firestore (asia-south1), anonymous Auth, Remote Config, AI Logic (Gemini Developer API), App Check (reCAPTCHA Enterprise score key; no billing needed) all provisioned from the CLI or REST. Debug token registered for dev. **Hardware gate: FAILED on the dev laptop**: Chrome 158, `LanguageModel` present, `availability()` = `unavailable` (4 GB RAM, 4 cores). |
| M2 | AI Logic hybrid core + diagnostics | ✅ | 3 roles in `src/firebase/ai.ts`; `/diag` page. Cloud writer verified `in_cloud`. ONLY_ON_DEVICE on this machine throws a handled error. Nano rows of the matrix are pending a capable machine. |
| M3 | Design system + shell | ✅ | Tokens (light/dark), IBM Plex, signal colours, header pills, shield dialog, toasts, tabs. |
| M4 | Deterministic privacy core | ✅ | 130 tests total across `src/core`. |
| M5 | Nano detector | ✅ (code + mocked tests) | Chunking, JSON constraint, verbatim validation, retry, stoplist. Real-model tuning is pending a capable machine. |
| M6 | Router, tasks, pipeline | ✅ | Integration test: the cloud mock never sees vault values. |
| M7 | Workspace UI | ✅ | Live highlight overlay, review view, manual redaction, pipeline view, outbound preview, output tabs, JSON table. |
| M8 | Firestore, ledger, Remote Config | ✅ | Rules verified live (4/4 rejections). Ledger and history work. RC real-time listener wired. |
| M9 | Offline, degradation, PWA | ✅ (partial matrix) | PWA via vite-plugin-pwa; Firestore persistent cache; offline queue; second-pass leak check. Verified: online Lite, offline Lite (blocked). Nano rows are pending. |
| M10 | Eval lab | ✅ (pattern baseline) | 25 notes / 135 gold labels. Pattern baseline measured; the hybrid run needs a capable machine. |
| M11 | Polish, a11y, onboarding, How it works | ✅ | Onboarding card, How it works page, reduced motion, keyboard paths, 390 px with no horizontal scroll (E2E-tested). |
| M12 | Docs, deploy, submission | 🟡 | README, docs, submission draft, deployed. **Video, Devpost form, repo visibility: user.** |
| M13 | Android companion (P2, gated) | ⏭ Skipped | Gate not met: no Nano-4 phone, solo, timeline. |

## Decisions and SDK findings

- **One download serves all instances.** `ChromeAdapterImpl.download()` only calls `LanguageModel.create()`; Chrome owns the model. Each `GenerativeModel` tracks its own `downloadPromise`, so `enableShield()` initialises every on-device-capable instance.
- **`PREFER_IN_CLOUD` falls back on any `FETCH_ERROR`** (this includes HTTP 429 and 500, which are wrapped as fetch errors) as well as `ERROR` and `API_NOT_ENABLED`. This is safe because that path only carries redacted text.
- `systemInstruction` is ignored on device, so on-device instances use `initialPrompts` with a system role.
- `responseJsonSchema` (plain JSON Schema) is used for cloud structured output; `responseConstraint` is used on device.
- **Default cloud model is `gemini-3.5-flash-lite`**, not `gemini-4-hydrogen`. Hydrogen returned 500 "high demand" on day 1. It can be switched in Remote Config (`cloud_model_name`) without a redeploy.
- **AI Logic "genai config"**: enabling the Gemini Developer API provider is not enough. The proxy needs `config.generativeLanguageConfig.apiKey`. A Gemini key restricted to `generativelanguage.googleapis.com` was created and set server-side; it is never in the client or the repo.
- **Bundle leak caught and fixed:** `const env = import.meta.env` inlined every `VITE_*` value, including the App Check debug token, into the production bundle. Variables are now referenced individually, and `dist/` is grepped for the token before every deploy.
- Name **alias expansion**: unambiguous parts of a multi-word name ("Rahul") map to the same placeholder. Shared surnames get their own placeholder instead of a guess.
- Browser API key restricted by HTTP referrer (hosting domains + localhost). The hosting `Referrer-Policy` was changed from `no-referrer` to `strict-origin-when-cross-origin` so the restriction works without exposing paths.
- Pattern layer v2 added institution/street suffix rules and a 27-city list chosen independently of the eval set. An early draft list contained eval-set towns; it was removed to avoid inflating the metric.

## Verification log (2026-11-25)

- Unit and integration: 130/130 (Vitest).
- E2E local: 10/10. E2E against hosted (real reCAPTCHA Enterprise): 10/10.
- Wire check: the single request to `firebasevertexai.googleapis.com` contained 17 placeholders and no name, phone or UHID.
- Firestore rules: rejected extra field `original`, `identifiersSent: 1`, a write to another uid, and a ledger delete.
- App Check enforcement for `ailogic` and `firestore`: live. A request with no App Check token now gets HTTP 401 (verified 17:31 UTC); the hosted E2E suite still passes 10/10 under enforcement.

## Known issues / TODO for a Nano-capable machine

1. Run the M9 matrix rows that involve Nano (online + Nano, offline + Nano, network drop mid-call).
2. Run the Eval lab hybrid column, export JSON to `eval/results-<date>.json`, and add the numbers to the README.
3. Tune `DETECTOR_SYSTEM` on the 4 samples and record the iterations here.
