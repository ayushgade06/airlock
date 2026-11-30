# YouTube upload

## Title (≤ 100 chars)
**Airlock: cloud Gemini for clinical notes, without the patient's identity | Firebase AI Logic hybrid**

Alternatives:
- Airlock: Gemini Nano is the bouncer, not the backup (#BuildHybridAI)
- Cloud-grade AI for clinicians. Patient identity stays on your machine. | Airlock

## Description
```
Airlock lets independent clinicians use cloud Gemini on their notes without sending the patient's identity anywhere. Built for #BuildHybridAI 2026 (Firebase AI Logic hybrid inference, Web/Chrome track).

How it works: Gemini Nano runs inside Chrome and strips identifiers on the device. Cloud Gemini writes the referral letter from placeholders like [PERSON_1], and the real names are restored locally. The key decision: raw text only ever goes to ONLY_ON_DEVICE, because PREFER_ON_DEVICE silently falls back to the cloud when Nano is missing. Redacted text may use PREFER_IN_CLOUD, and every badge comes from the SDK's inferenceSource.

▶ Try it (synthetic samples, no login): https://airlock-clinic-7f3k.web.app
▶ Code (Apache-2.0): https://github.com/ayushgade06/airlock

In this video
0:00 Who it's for, the problem, the hybrid split
0:25 Live: review, redact, what leaves the device, cloud draft, names restored
1:03 Egress ledger: exact payload, identifiers sent: 0
1:17 Offline: blocked without Nano, input kept
1:33 The decision: bouncer, not backup
1:55 Proof: egress guard, 130 unit + 10 E2E tests, App Check 401, Remote Config, Eval lab baseline
2:29 Close

Honest notes: this recording was made on a laptop where Gemini Nano is unavailable, so the app runs as the "Lite shield" (pattern detection + required human review). On-device detection needs desktop Chrome on capable hardware. All patient data shown is synthetic. Airlock is assistive de-identification, not a compliance certification, and gives no medical advice.

Built with Firebase AI Logic, App Check (reCAPTCHA Enterprise), Authentication, Firestore, Remote Config and Hosting.
Voiceover: synthetic (AI) voice.
#BuildHybridAI #Firebase #Gemini #GeminiNano #ChromeAI
```
> Make the GitHub repo public before posting (it was created private on 2026-11-25). Upload `out/airlock-film.srt` as English subtitles on the clean version, or upload the captioned MP4.

## Thumbnails (1280×720, Remotion stills in `src/Thumb.tsx`)
| Option | Idea | Render |
|---|---|---|
| **Thumb1** (recommended) | Dark teal. "Cloud AI. **0 patient identifiers** sent." next to real crops of the ledger "Identifiers sent 0" card and the What-the-cloud-saw panel. | `npx remotion still Thumb1 out/thumb-1.png` |
| Thumb2 | Paper. "The on-device model is the **bouncer**, not the backup." with ONLY_ON_DEVICE / PREFER_IN_CLOUD chips. Best for a dev and judge audience. | `npx remotion still Thumb2 out/thumb-2.png` |
| Thumb3 | Before/after: the real highlighted note (ON YOUR LAPTOP) → the redacted outbound text (WHAT THE CLOUD SEES), plus the tagline. | `npx remotion still Thumb3 out/thumb-3.png` |
All three use only real UI crops of synthetic data and Airlock's own mark.

## ⚠ Before uploading: the AI-voice risk
The project plan (HACKATHON_PROJECT_PLAN.md, "AI voiceover (forum question unanswered) → record your own voice") flags that the organisers never said whether synthetic voiceovers are allowed. The Devpost rules and FAQ pages return HTTP 403 to automated fetches, so this was **not** re-checked during production. Before you upload the Ava version:
1. Open https://firebasehybridaihackathon.devpost.com/rules and /details/faqs (and the Discussion tab) in your browser and search for "voice", "AI-generated" and "text-to-speech".
2. If it's still unanswered, ask in the Devpost discussion or message the organisers.
3. Fallback: record your own voice over `VOICEOVER_SCRIPT.md`, export one WAV per line to `public/vo/<id>.mp3` (same ids), then re-run `py scripts/voiceover.py` (delete the `public/vo/*.json` metadata so it doesn't re-synthesise) and `py scripts/audio.py`. Simplest alternative: replace the VO track only and keep the timing by matching each line's length.
