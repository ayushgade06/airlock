## Inspiration
Independent clinicians (GPs, physiotherapists, psychologists) write referral letters and SOAP notes late at night, on their own laptops. Cloud AI can draft those in seconds, but only if you paste a patient's name, phone number and hospital ID into someone else's servers. On-device AI is private, but too small for long clinical documents. Hybrid inference meant we didn't have to choose.

## What it does
Airlock is an airlock for clinical notes:

1. **Detect, on device.** Gemini Nano (JSON-schema constrained) plus deterministic patterns find names, places, organisations, dates, phone numbers, emails and ID numbers. Nano's output is accepted only if it's a verbatim substring of the note.
2. **Review.** Identifiers are highlighted in the note. Click one to keep it, or select missed text and press `Ctrl+Shift+R`. You see **the exact text that will leave the device**, with a live "0 identifiers" check, before anything is sent.
3. **Route.** A pure function decides where each task may run and shows its reasoning. Light tasks (patient summary, medication list) run entirely on Gemini Nano, on the raw note, even offline. Heavy tasks (referral letter, SOAP note) go to cloud Gemini, **redacted**. Offline without Nano, nothing runs and your text is kept.
4. **Guard.** A deterministic egress guard re-checks every outbound payload and every Firestore write. A name, alias, re-cased name or re-formatted phone number (`98201-44321`) blocks the request.
5. **Restore, on device.** `[PERSON_1]` becomes "Rahul Deshpande" again, from an AES-GCM vault in IndexedDB. Restored names are underlined, and "What the cloud saw" shows the exact exchange.
6. **Log.** Every request that actually ran in the cloud (per the SDK's `inferenceSource`) writes an append-only egress-ledger receipt to Firestore with the exact redacted payload and `identifiersSent: 0`.

## How we built it: Firebase AI Logic hybrid, chosen per step by what the data is

| Step | Data | `InferenceMode` |
|---|---|---|
| Detect identifiers | raw note | `ONLY_ON_DEVICE` + `responseConstraint` (JSON schema) |
| Light tasks | raw note | `ONLY_ON_DEVICE` |
| Heavy tasks | **redacted** note | `PREFER_IN_CLOUD` (model name from Remote Config) |
| Second-pass leak check | redacted note | `ONLY_ON_DEVICE` |
| Restore names | model output | no model, deterministic and local |

**The key decision: the on-device model is the bouncer, not the backup.** `PREFER_ON_DEVICE` silently falls back to the cloud when Nano is unavailable (we confirmed it in `callCloudOrDevice` in `@firebase/ai` 3.1.0). For raw patient text, that's a privacy leak. So raw text only ever goes to `ONLY_ON_DEVICE` instances, any raw-text result that reports a cloud source is discarded, and every badge in the UI comes from `response.inferenceSource`, never from our intent. `PREFER_IN_CLOUD` falling back to Nano offline is harmless, because that path only carries placeholders.

**Also used:**
- **App Check** with reCAPTCHA Enterprise, *enforced* for AI Logic and Firestore. A request without a token gets HTTP 401.
- **Anonymous Auth.**
- **Firestore:** redacted documents and the ledger. Rules enforce owner-only access, a closed schema, size caps, append-only receipts, and `identifiersSent == 0`.
- **Remote Config:** cloud model name, on-device size threshold, review policy and entity types, with real-time updates.
- **Hosting:** an installable PWA with an offline shell.
- **Frontend:** React, TypeScript, Tailwind and Vite. There is no custom backend.

`initializeDeviceModel()` runs from a user gesture with a download progress bar. Status comes from `LanguageModel.availability()`.

## Challenges we ran into
- **The silent-fallback hazard** above: the same SDK call is a privacy feature or a privacy bug depending on the mode.
- **Small-model NER:** we constrain Nano with a JSON schema, accept only verbatim substrings, retry malformed JSON once, and merge with patterns. Name parts are expanded into aliases, so a later bare "Rahul" is caught too.
- **Placeholder fidelity:** rehydration tolerates `[ person_1 ]` variants and flags placeholders the model invented.
- **Proving it:** we caught our own build inlining the App Check debug token into the bundle and fixed it. Production bundles are now grepped for it before every deploy.
- **Hardware:** our development laptop reports Gemini Nano as `unavailable` (4 GB RAM). So we built a first-class **Lite shield** for browsers without Nano: patterns plus a mandatory "I reviewed" confirmation gate the cloud request. The Nano path itself is unit-tested against a mocked model.

## Accomplishments that we're proud of
- **0 identifiers sent** on every ledger receipt. This is enforced three ways: the egress guard, Firestore rules, and E2E tests that intercept the real request to AI Logic.
- **130 unit and integration tests** pass, plus **10 Playwright E2E tests** against the live app, under real App Check enforcement.
- **An honest Eval lab:** 25 synthetic notes with 135 hand-labelled identifiers, run in the browser. Patterns alone reach 58.5% recall at 100% precision (100% on dates, phones and emails), but find only 17 of 44 person names. That gap is exactly what Gemini Nano is for, and it's why the Lite shield requires human review.

## What we learned
Hybrid is most valuable when **the routing decision is the product**. Choosing the inference mode per step, by data sensitivity rather than availability, turned a convenience feature into a privacy guarantee.

## What's next
- Run the Eval lab's Gemini Nano + patterns column on Nano-capable hardware and publish the numbers.
- Android (Gemini Nano) and iOS (Apple Foundation Models) with the same per-step pattern.
- Other professions that handle other people's data: legal, HR, social work.

## Built during the hackathon
Everything was built between Nov 25 and Nov 30, 2026. No pre-existing code beyond open-source libraries (React, React Router, Firebase JS SDK, Tailwind CSS, idb-keyval, lucide-react, vite-plugin-pwa, Vitest, Testing Library, Playwright). Built with Claude Code as the coding assistant. Fonts: IBM Plex (OFL).

*All sample data is synthetic. Airlock is assistive de-identification, not a HIPAA or DPDP compliance certification, and it gives no medical advice.*
