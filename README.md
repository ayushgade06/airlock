# Airlock

**Cloud-grade AI. Patient identity stays on your machine.**

Airlock lets clinicians use cloud Gemini on their patient notes without sending the patient's identity anywhere. Gemini Nano runs inside Chrome and strips every identifier on the device, the cloud only ever sees `[PERSON_1]`, and the real names are restored locally. It is built on **Firebase AI Logic hybrid inference**, and the hybrid split is the product itself: the on-device model is the bouncer, not the backup.

- **Live app:** https://airlock-clinic-7f3k.web.app
- **Built for:** #BuildHybridAI 2026, Web (Chrome) track
- **License:** Apache-2.0

![Review screen: identifiers highlighted on device, with the exact outbound payload](docs/screens/2-review-outbound.png)

---

## The problem

Clinicians write referral letters, SOAP notes and patient instructions late at night. Cloud LLMs do this well, but only if you paste identifiable patient data into someone else's servers. That conflicts with privacy law and ethics (HIPAA Safe Harbor's 18 identifiers in the US, India's Digital Personal Data Protection Act 2023). On-device models are private but too small for long clinical documents. So clinicians have to pick between productivity and privacy.

**Who it's for:** independent and small-practice clinicians and therapists (GPs, physiotherapists, psychologists) who write their own notes on a laptop. The same engine works for anyone who handles other people's data, such as lawyers, HR and social workers.

## What it does

1. **Detect (on device).** Gemini Nano (JSON-schema-constrained) plus deterministic patterns find names, places, organisations, dates, phone numbers, emails and ID numbers. Nano's output is accepted only when it is a verbatim substring of the note.
2. **Review.** Identifiers are highlighted in the note. Click to exclude one, or select text and press `Ctrl+Shift+R` to redact it. You see the **exact text that will leave the device** before anything is sent.
3. **Route.** A pure function decides where each task may run, and shows its reasoning:
   - Light tasks (patient summary, medication list) that fit Nano run **entirely on device**, on the raw note.
   - Heavy tasks (referral letter, SOAP note) go to **cloud Gemini, redacted**.
   - Offline with Nano: runs on device. Offline without Nano: blocked (input kept), or queued until you are back online.
4. **Guard.** A deterministic egress guard re-checks every outbound payload and every Firestore write. A name, alias, re-cased name or re-formatted phone number blocks the request.
5. **Restore (on device).** Placeholders in the reply are swapped back from an encrypted local vault. The UI shows an integrity report covering placeholders that were restored, unknown or unused.
6. **Log.** Every request that *actually ran in the cloud* (per the SDK's `inferenceSource`) writes an append-only **egress ledger** receipt to Firestore with the exact redacted payload. On-device runs write no receipt, because no request was made.

## How Airlock uses Firebase AI Logic

Inference mode is chosen **per step, by what the data is**:

| Step | Data | `InferenceMode` | Why | Code |
|---|---|---|---|---|
| Detect identifiers | Raw note | `ONLY_ON_DEVICE` + `responseConstraint` (JSON schema) | Raw text must never fall back to the cloud | [`src/firebase/ai.ts:49`](src/firebase/ai.ts#L49) |
| Light tasks | Raw note | `ONLY_ON_DEVICE` | Fits Nano: zero egress, works offline | [`src/firebase/ai.ts:64`](src/firebase/ai.ts#L64) |
| Heavy tasks | **Redacted** note | `PREFER_IN_CLOUD` (model name from Remote Config) | Cloud quality. Offline, the SDK falls back to Nano, which is harmless because the text is already redacted | [`src/firebase/ai.ts:81`](src/firebase/ai.ts#L81) |
| Second-pass leak check | Redacted note | `ONLY_ON_DEVICE` | Nano re-reads the outbound text for anything that survived | [`src/core/pipeline.ts`](src/core/pipeline.ts) `secondPass` |
| Restore names | Model output | No model | Deterministic local substitution | [`src/core/rehydrate.ts:8`](src/core/rehydrate.ts#L8) |

**The key insight:** Airlock never uses `PREFER_ON_DEVICE`. When Nano is unavailable, that mode silently falls back to the cloud, and here that would ship the raw patient note off-device. I confirmed this in the SDK source (`callCloudOrDevice` in `@firebase/ai` 3.1.0). Raw text therefore only ever goes to `ONLY_ON_DEVICE` instances, and a raw-text result that reports a cloud source is discarded ([`src/core/pipeline.ts:123`](src/core/pipeline.ts#L123)).

Other SDK details handled:
- **Honest provenance.** Every badge comes from `response.inferenceSource` ([`src/firebase/ai.ts:106`](src/firebase/ai.ts#L106)), never from what we intended. If the cloud fails and `PREFER_IN_CLOUD` falls back to Nano, the UI says so and no ledger receipt is written.
- **`initializeDeviceModel()` from a user gesture**, with a download progress bar ([`src/firebase/ai.ts:171`](src/firebase/ai.ts#L171)). Status comes from `LanguageModel.availability()`: unsupported, unavailable, downloadable, downloading or available.
- `PREFER_IN_CLOUD` falls back on **any** fetch error, including 429 and 500 from the cloud (verified in `errorsCausingFallback`). This is safe only because that path carries redacted text. Without Nano, transient errors retry with 1 s, 2 s and 4 s backoff.
- On-device web sessions are single-turn and `countTokens` is unavailable on device, so routing uses a chars/4 estimate against a Remote Config threshold.

### Other Firebase products

| Product | Use | Code |
|---|---|---|
| **App Check** | reCAPTCHA Enterprise on the hosted app, debug token in dev only. **Enforced** for AI Logic and Firestore. | [`src/firebase/appCheck.ts`](src/firebase/appCheck.ts) |
| **Authentication** | Anonymous sign-in scopes each browser's data, with no personal data collected | [`src/firebase/auth.ts`](src/firebase/auth.ts) |
| **Firestore** | Redacted documents and the egress ledger, with offline persistence. Every write passes the egress guard. | [`src/firebase/db.ts`](src/firebase/db.ts), [`firestore.rules`](firestore.rules) |
| **Remote Config** | Cloud model name, on-device size threshold, Lite-shield review gate, enabled entity types, with real-time updates (`onConfigUpdate`) | [`src/firebase/remoteConfig.ts`](src/firebase/remoteConfig.ts), [`remoteconfig.template.json`](remoteconfig.template.json) |
| **Hosting** | PWA with offline app shell | [`firebase.json`](firebase.json) |

**Firestore rules** enforce owner-only access, a closed schema (a write with an extra `original` field is rejected), size caps, and an append-only ledger that rejects any receipt with `identifiersSent != 0`. All four were verified against the live project.

## Architecture

```mermaid
flowchart LR
  subgraph Device["Clinician laptop: Chrome"]
    UI["React UI"] --> PIPE["Pipeline"]
    PIPE --> ROUTER["Router (pure)"]
    PIPE --> PAT["Pattern detector"]
    PIPE --> NANO["Gemini Nano detector<br/>ONLY_ON_DEVICE + JSON schema"]
    PIPE --> VAULT[("Vault: IndexedDB<br/>AES-GCM, non-extractable key")]
    PIPE --> GUARD["Egress guard"]
    PIPE --> LOCALW["Local writer<br/>ONLY_ON_DEVICE"]
    PIPE --> REHY["Rehydrator"]
  end
  GUARD -- "redacted text only" --> CLOUDW["Cloud writer<br/>PREFER_IN_CLOUD"]
  CLOUDW -. "offline fallback (redacted)" .-> NANOFB["Gemini Nano"]
  subgraph Firebase
    AC["App Check: reCAPTCHA Enterprise"]
    AUTH["Auth: anonymous"]
    FS[("Firestore: redacted docs + ledger")]
    RC["Remote Config: model + policy"]
    GEM["Gemini via AI Logic"]
  end
  CLOUDW --> GEM
  PIPE --> FS
  UI --> RC
  UI --> AUTH
  AC -. attests .-> GEM
  AC -. attests .-> FS
```

There is no custom backend. The privacy core ([`src/core/`](src/core)) is pure TypeScript and is tested without a model: patterns, merge, placeholders (with name-alias expansion), redaction, rehydration, the guard, the router, the chunker, Nano output validation, the pipeline and metrics. More detail is in [`docs/architecture.md`](docs/architecture.md).

## Measured, not claimed: Eval lab

`/lab` runs the detector over **25 synthetic notes with 135 hand-labelled identifiers** ([`eval/notes.json`](eval/notes.json)), entirely in the browser. *Leak rate* counts identifiers still present after redaction and before human review. For people, any surviving name part counts as a leak.

| Detector | Recall | Precision | Leak rate before review | People | Places | Orgs | Dates / phones / emails |
|---|---|---|---|---|---|---|---|
| Patterns only, first version | 40.7% | 100% | 60.0% | 17/44 | 1/31 | 0/22 | 100% |
| **Patterns only, current (Lite shield)** | **58.5%** | **100%** | **42.2%** | 17/44 | 13/31 | 12/22 | 100% |
| Gemini Nano + patterns | *run on a Nano-capable machine; see Known limitations* | | | | | | |

The pattern layer handles structured identifiers perfectly but misses most bare names, places and organisations. Closing that gap is Gemini Nano's job, and it is why the Lite shield requires human review. The current pattern layer adds institution and street suffixes and a 27-entry list of large cities, chosen independently of the eval set.

## Screens

| | |
|---|---|
| ![Live highlights](docs/screens/1-workspace-highlights.png) | ![Final letter, names restored](docs/screens/3-final-restored.png) |
| ![What the cloud saw](docs/screens/4-cloud-view.png) | ![Egress ledger](docs/screens/5-ledger.png) |
| ![Eval lab](docs/screens/7-eval-lab.png) | ![Mobile](docs/screens/8-mobile.png) |

## Testing instructions for judges

1. Open **https://airlock-clinic-7f3k.web.app** in **desktop Chrome 148+**.
2. **Full shield (on-device):** enable `chrome://flags` → *Gemma 4 for Built-in AI*, then restart Chrome. Hardware needs a GPU with more than 4 GB VRAM, or 16 GB RAM and 4+ cores, plus 22 GB free disk. Click **Enable on-device shield** (top right) to download Gemini Nano once.
3. Click **Knee: ortho referral** → **Scan for identifiers** → review the highlights and **What leaves this device** → **Send redacted text to Gemini**. Open **What the cloud saw** and the **Egress ledger**.
4. Switch to **Patient-friendly summary**. It runs on the device and makes no network request. Turn Wi-Fi off and it still works.
5. **Without Nano** (any other browser or machine): Airlock runs as the **Lite shield**. Pattern detection plus a mandatory "I reviewed" confirmation gate the cloud request. Select missed names and press **Redact selection**.
6. `/diag` exercises each AI Logic model role directly and shows `inferenceSource`.

All sample notes are **synthetic**.

## Run locally

Requirements: Node 22+, a Firebase project on the Spark plan.

```bash
npm install
cp .env.example .env.local      # fill in your Firebase web config + reCAPTCHA Enterprise site key
npm run dev                     # http://localhost:5173
```

Firebase setup (all of it was done from the CLI for this project):

```bash
npx firebase login
npx firebase use <project-id>
export FIREBASE_CLI_EXPERIMENTS=ailogic,appcheckadmin
npx firebase ailogic:providers:enable gemini-developer-api        # then click "Get started" in Console → AI Logic
                                                                  # (stores the server-side Gemini key; never in the client)
npx firebase firestore:databases:create "(default)" --location asia-south1
npx firebase appcheck:providers:set recaptcha-enterprise --app <appId> --site-key <key>
npx firebase appcheck:debugtokens:create --app <appId> --no-save-local   # put it in VITE_APPCHECK_DEBUG_TOKEN
npx firebase deploy --only auth,firestore,remoteconfig,hosting
npx firebase appcheck:services:set ailogic ENFORCED
npx firebase appcheck:services:set firestore ENFORCED
```

Do **not** add `localhost` to the reCAPTCHA key's domains. Local development attests with the debug token, which is only read when `import.meta.env.DEV` is true and is verified absent from production bundles.

## Tests

```bash
npm run typecheck && npm test && npm run build   # 130 unit + integration tests (Vitest)
npm run test:e2e                                 # 10 Playwright tests in local Chrome (real Firebase)
BASE_URL=https://airlock-clinic-7f3k.web.app npm run test:e2e
```

Highlights:
- **The pipeline integration test** spies on the cloud model and asserts it never receives any vault value or alias ([`src/core/pipeline.test.ts`](src/core/pipeline.test.ts)).
- **The guard** catches exact, re-cased, re-spaced, alias and digit-reformatted leaks (`+91 98201 44321` written as `98201-44321`).
- **E2E** intercepts the real request to AI Logic and asserts that no identifier is on the wire. It also covers the Lite-shield review gate, the ledger receipt, offline blocking, and 390 px layouts on every route.

## Known limitations

- **Gemini Nano numbers are not in this README yet.** The development laptop reports `LanguageModel.availability() = "unavailable"` (4 GB RAM), so the Nano path has only been exercised in unit tests with a mocked model. The hybrid column of the Eval lab must be run on a Nano-capable machine.
- De-identification is assistive, not a guarantee. Detection can miss things, which is why review is part of the flow.
- Airlock is designed around de-identification principles. It is **not** a HIPAA or DPDP compliance certification, and it does not give medical advice.
- Gemini Nano on the web needs desktop Chrome on capable hardware. Elsewhere Airlock runs as the Lite shield.

## Built during the hackathon

Built during #BuildHybridAI (Nov 25–30, 2026). There is no pre-existing code beyond the open-source libraries in `package.json`: React, React Router, Firebase JS SDK, Tailwind CSS, idb-keyval, lucide-react, vite-plugin-pwa, Vitest, Testing Library and Playwright. Fonts are IBM Plex (SIL OFL). Built with Claude Code.
