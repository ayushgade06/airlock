# Airlock film: production plan

**Film:** 2:38.6 (4759 frames @ 30 fps), 1920×1080. The rule is ≤ 3:00, and the brief targets ≤ 2:50.
**Story:** one real decision the product makes: *the on-device model is the bouncer, not the backup.* `PREFER_ON_DEVICE` silently falls back to the cloud, so raw text goes only to `ONLY_ON_DEVICE`, redacted text may `PREFER_IN_CLOUD`, and every badge comes from `inferenceSource`.
**Scenario:** the built-in synthetic sample "Knee: ortho referral", run on the live app (https://airlock-clinic-7f3k.web.app) as the **Lite shield**. This machine reports Gemini Nano "unavailable", so no on-device inference is shown or claimed.
**Look:** the app's own tokens (`airlock/src/styles.css`): paper `#F7F5F0`, teal `#0F5257`, green = on device, indigo = cloud, amber = review, red = blocked. Type is IBM Plex Sans/Mono (OFL). There is one dark teal surface, used for the problem beat and the end card. No gradients-as-decoration and no third-party logos.

## Rubric mapping (four equal criteria, from HACKATHON_PROJECT_PLAN.md §1)
| Criterion | Where it's earned |
|---|---|
| Technological implementation (incl. hybrid use) | 0:12 hybrid split · 1:34 the decision (SDK source evidence) · 1:55 guard, tests, App Check 401, Remote Config |
| Design (complete product) | 0:25–1:34: real end-to-end flow on the live app: review, redact, outbound preview, cloud, restore, ledger, offline block |
| Potential impact | 0:00 who (independent clinicians) and the problem · 0:45 "what leaves this device" · 1:03 ledger receipt |
| Quality of the idea | 1:34 "bouncer, not backup": routing by data sensitivity, not by availability |
| FAQ: first 30 s = who, problem, how | Who 0:01, problem 0:06, how 0:12–0:25 |

## Scenes
| # | Time | Scene (component) | Narration | Visuals and assets | Motion | Out |
|---|---|---|---|---|---|---|
| 1 | 0:00–0:26 | **Hook** (`Hook.tsx`) | h1–h4 | Night teal: "Referral letters, in seconds." (kinetic, word-cued) → two cards: CLOUD AI "Needs the patient's data." / ON-DEVICE AI "Too small for the job." → paper: real `/how` screenshot. Highlights one at a time: *Detect & review* (green) → *Gemini via AI Logic* (indigo) → *Vault* (green). | Mask reveals on spoken words; two camera keys over the diagram | fade |
| 2 | 0:25–1:04 | **Workspace** (`Workspace.tsx`) | w1–w5 | Settled stills crossfaded on the narration: `ws1-highlights` → `ws2-review` (Lite shield pill, "Patterns, on device", "Needs review") → `ws3-select` (Kothrud, then Swiftbite, then the Redact button) → `ws3b-redacted` → `ws4-outbound` (exact outbound text, then "0 identifiers") → `ws5-cloud` (indigo Generate) → `ws6-final` (restored name) → `ws7-cloudsaw` (`[PERSON_1]`). Honesty pill: "THIS LAPTOP: GEMINI NANO 'UNAVAILABLE' → LITE SHIELD". | ≤ 2 camera keys per still; one highlight at a time | fade |
| 3 | 1:03–1:18 | **Ledger** (`Ledger.tsx`) | l1–l2 | `ledger` still: inferenceSource line → payload → "Identifiers sent 0". Then a typeset excerpt of `firestore.rules:24-33` with the append-only line, then `identifiersSent == 0` lit. | 2 keys; card rises over a paper wash | fade |
| 4 | 1:17–1:34 | **Offline** (`Offline.tsx`) | o1–o2 | `how-table`: the Light-task row (ONLY_ON_DEVICE), with the pill "ON-DEVICE RUN NOT FILMED: NEEDS NANO-CAPABLE CHROME". Then the real `offline` still: Offline pill → blocked button → note kept → router reason. | 2 keys | **wipe** |
| 5 | 1:33–1:56 | **Decision** (`Decision.tsx`) | d1–d3 | Paper: "The on-device model is **the bouncer**, not the backup." → CLAIM (PREFER_ON_DEVICE "sounds private") → EVIDENCE (Nano missing → silently calls the cloud; `callCloudOrDevice()` in @firebase/ai 3.1.0) → VERDICT stamp "✕ RAW NOTE LEAVES" → rule rows: Raw note → ONLY_ON_DEVICE · Redacted note → PREFER_IN_CLOUD · Every badge ← inferenceSource, with `ai.ts` line refs. | Word-cued card rises; stamp scale 1.6 → 1 | fade |
| 6 | 1:55–2:30 | **Proof** (`Proof.tsx`) | p1–p5 | Guard test excerpt (vault phone → "digits reformatted" row → EgressViolation) → captured terminal output: 130 unit / 10 E2E → App Check replay `HTTP 401` + Remote Config `cloud_model_name` → live `/lab`: recall row, precision row, people 17/44, then the empty Gemini Nano column, labelled "RUN ON A NANO-CAPABLE MACHINE". Pill: "58.5% (TABLE ROUNDS TO 59%)". | Segment crossfades; one lit line at a time | fade |
| 7 | 2:29–2:38.6 | **Close** (`Close.tsx`) | c1 | Night teal: Airlock mark + name, tagline in two lines, URL, "BUILT WITH FIREBASE AI LOGIC · HYBRID INFERENCE". Holds; no fade to black. | Mask reveals | end |

## Capture (reproducible: `node scripts/capture.mjs`)
- Playwright with local Chrome (the repo's own `playwright`), 1440×900 CSS px at deviceScaleFactor 2, light scheme, reduced motion, onboarding dismissed. Targets the live hosted app.
- Every highlight rect is measured from the live DOM at capture time (`capture/rects.json`). The `/how` diagram boxes were measured from the PNG (`src/rects.extra.json`) and verified with `scripts/rectcheck.py`.
- Page text for each state is in `capture/*.txt`. Also recorded: the outbound request bodies (`capture/wire.txt`, no identifiers), and the App Check replay (`capture/appcheck.txt`).
- Each capture run is a new anonymous user, so the ledger shows exactly that run's one receipt.

## Honesty notes
- **Real:** every app screen, the outbound payload, the ledger receipt, the offline block, the Eval lab baseline, the test output and the 401.
- **Typeset, not screenshots (labelled with file and line):** firestore.rules, privacy.test.ts, remoteconfig.template.json, ai.ts line refs, terminal output (trimmed with "…").
- **Not shown, and stated as not shown:** on-device detection, green ON_DEVICE badges for a Nano run, a Wi-Fi-off summary, and Eval lab hybrid numbers. This machine has no Gemini Nano.
- **Cut:** mobile layout, `/diag`, and the history drawer (time).
- **Fixed during production:** the first capture redacted only Kothrud, and the wire check showed the employer name "Swiftbite" reached the cloud. The film now redacts both and says so (w2). The real sent payload is clean (16 identifier strings, 0 hits).

## Sound
An original synthesized bed from `scripts/audio.py`: pads, sparse plucks after the workspace reveal, and a resolution chord on the end card. It is ducked under every voice line. The few SFX are soft clicks on the problem cards and ticks on "zero", "zero", "ten", "401" and "seventeen". There is no licensed music. `master.sh` masters loudness to −16 LUFS / −1.5 dBTP.
