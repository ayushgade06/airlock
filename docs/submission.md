# Devpost submission draft

**Name:** Airlock
**Tagline:** Cloud-grade AI. Patient identity stays on your machine.
**Platform:** Web (Chrome)
**Links:** https://airlock-clinic-7f3k.web.app · GitHub repo · YouTube video (≤ 3:00)

## Inspiration
Clinicians spend their evenings on paperwork. Cloud AI could write a referral letter in seconds, but only if you paste a patient's name, phone number and hospital ID into someone else's servers. On-device AI is private but too small for long documents. Hybrid inference let us stop choosing.

## What it does
Airlock is an airlock for clinical notes. Gemini Nano runs inside Chrome and finds every identifier (names, places, organisations, dates, phone numbers, IDs). You review the highlights and see the exact text that will leave your device. Cloud Gemini then writes the referral letter or SOAP note from placeholders like `[PERSON_1]`, and the real names are restored on your machine. Light tasks, such as patient summaries and medication lists, never leave the device at all, even offline. An append-only egress ledger keeps a receipt of every cloud request, with "identifiers sent: 0".

## How we built it
Firebase AI Logic hybrid inference, with the mode chosen per step by the data:

| Step | Data | Mode |
|---|---|---|
| Detect identifiers | raw | `ONLY_ON_DEVICE` + JSON-schema `responseConstraint` |
| Light tasks | raw | `ONLY_ON_DEVICE` |
| Heavy tasks | redacted | `PREFER_IN_CLOUD` (model name from Remote Config) |
| Second-pass leak check | redacted | `ONLY_ON_DEVICE` |
| Restore names | output | deterministic, local |

Also used: App Check with reCAPTCHA Enterprise, enforced for AI Logic and Firestore. Anonymous Auth. Firestore for redacted documents and the ledger, with closed-schema, append-only rules. Remote Config for the model name and privacy policy, with real-time updates. Hosting as a PWA. React, TypeScript, Tailwind, Vite. The privacy core is pure TypeScript with 130 tests, plus Playwright E2E that inspects the real network request.

## Challenges
- **The silent-fallback hazard.** `PREFER_ON_DEVICE` quietly falls back to the cloud when Nano is missing. For raw patient text, that is a privacy leak. Airlock uses `ONLY_ON_DEVICE` for anything raw and discards any raw-text result that reports a cloud source.
- **Small-model NER.** Nano output is accepted only when it is a verbatim substring of the note. Results are merged with deterministic patterns, and name parts are expanded into aliases so a later bare "Rahul" is caught too.
- **Placeholder fidelity.** Rehydration tolerates `[ person_1 ]` variants and flags placeholders the model invented.
- **Proving it.** A deterministic egress guard (case, spacing and digit-format aware) runs before every cloud call and every Firestore write. We also caught our own build inlining an App Check debug token into the bundle, and fixed it.

## Accomplishments
- 0 identifiers sent across every ledger receipt, verified by the guard, by Firestore rules, and by inspecting the real request in E2E.
- An honest eval: 25 synthetic notes and 135 labelled identifiers. Patterns alone reach 58.5% recall (100% on dates, phones and emails), but only 17 of 44 people, which is the gap Gemini Nano closes. *(Add the Nano + patterns numbers from a capable machine.)*

## What we learned
Hybrid is most valuable when the routing decision is the product. The same SDK call can be a privacy feature or a privacy bug depending on the `InferenceMode`.

## What's next
Android and iOS with the same per-step pattern (detection on device, generation in the cloud). Other professions that handle other people's data: legal, HR, social work.

---

## Video plan (≤ 2:50, own voice, English captions)
| Time | Shot |
|---|---|
| 0:00–0:25 | Who (clinician), problem (cloud AI vs patient privacy), how (Nano redacts on device, Gemini writes in the cloud, names restored locally) |
| 0:25–1:15 | Load sample → green on-device detection → toggle a chip → "What leaves this device" → send → indigo cloud stage → final letter with names → "What the cloud saw" |
| 1:15–1:40 | Egress ledger: exact payload, "Identifiers sent: 0" |
| 1:40–2:05 | Wi-Fi off → patient summary runs on device; heavy task queues |
| 2:05–2:25 | Lite shield in another browser: review gate |
| 2:25–2:45 | Mode-per-step table, guard test run, Remote Config model switch, eval numbers |
| 2:45–2:50 | URL |

## Screenshot checklist
`docs/screens/`: 1 workspace highlights · 2 review + outbound payload · 3 final restored · 4 cloud view · 5 ledger · 6 how it works · 7 eval lab · 8 mobile. Add an **offline on-device run** screenshot from a Nano-capable machine.

## Final checklist
- [x] AI Logic imported and called at runtime (`src/firebase/ai.ts`, `src/core/pipeline.ts`)
- [x] App Check (reCAPTCHA Enterprise; enforced)
- [x] Apache-2.0 LICENSE
- [x] Hosted URL live
- [x] README with setup, value prop, judge testing instructions
- [ ] GitHub repo **public**, license visible in About
- [ ] Nano-capable run: eval numbers + offline demo footage
- [ ] YouTube video public, ≤ 3:00
- [ ] Devpost form submitted before Mon Nov 30 2:00 PM PT; tag `v1.0-submission`
