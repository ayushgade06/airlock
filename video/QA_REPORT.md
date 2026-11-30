# QA report: Airlock film

**Status: everything up to the render is built and checked. The video itself has not been rendered**, because the machine was low on memory and the user asked for no render. The rows marked **PENDING RENDER** must be run after `bash scripts/master.sh` (see `README.md`). Nothing below claims a check that wasn't run.

## Done (no render needed)
| Check | Method | Result |
|---|---|---|
| Length vs rules | `src/timeline.json` (from real voice clip durations) | **2:38.0** (4741 f @ 30 fps). The rule is ≤ 3:00 and the brief ≤ 2:50. ✅ |
| First 30 s = who / problem / how | Timeline | Who 0:01, problem 0:06, hybrid split 0:12–0:25. ✅ |
| Voice = Ava only | `narration.json` `voice`, per-clip metadata `public/vo/*.json` | All 21 clips are `en-US-AvaMultilingualNeural`. ✅ |
| Transcript vs script | `py scripts/asr_check.py out/audio_preview.wav` (faster-whisper small.en on the VO + music mix) → `out/qa/asr_report.txt` | Every line matches. Fixed: c1 "Cloud-grade AI" was heard as "cloud grande", so it is now spoken as "A.I." and re-verified in the mix ("Airlock, cloud-grade AI patient identity…"). Benign: "Lite shield" → "light shield" (homophone); first word "If" dropped at t = 0 (Whisper start-of-file). |
| Caption sync | Same run | Median caption → speech offset **+0.033 s** over 61 phrases (min −0.89 s, which is the t = 0 artefact; max +0.38 s). ✅ |
| Every claim sourced | `VOICEOVER_SCRIPT.md` → Fact sources | 21/21 lines sourced to repo files or captured page text. ✅ |
| Nothing identifying on the wire (the footage's own run) | `capture/wire.txt` (real request bodies) searched for 16 identifier strings | **0 hits.** The first capture had "Swiftbite" in it (patterns missed the employer), so it was re-captured with Swiftbite redacted and the narration updated. ✅ |
| App Check enforced | `capture/appcheck.txt`: the app's real request replayed without `X-Firebase-AppCheck` | `HTTP 401 "Firebase App Check token is invalid."` ✅ |
| Test claims | Re-ran 2026-11-25: `npx vitest run` → `capture/tests-unit.txt`; `BASE_URL=<live> npx playwright test airlock.spec.ts` → `capture/tests-e2e.txt` | 130/130 unit, 10/10 E2E against the live app. ✅ |
| SDK fallback claim | Read `@firebase/ai` 3.1.0 `callCloudOrDevice` | The `PREFER_ON_DEVICE` case returns `inCloudCall()` when `isAvailable()` is false. ✅ |
| Highlight placement | Rects measured from the live DOM (`capture/rects.json`); `py scripts/rectcheck.py` draws them on the PNGs → `out/qa/rects_sheet.jpg`, inspected | All boxes on target. The `/how` diagram rects were measured from the PNG and checked the same way. ✅ |
| Stale UI states | Each still checked against its page-text dump (`capture/*.txt`); the shots were viewed | ws6 re-captured scrolled to the top ("Dear Dr. Anand Joshi…"); ws3b added so the redaction is visible. ✅ |
| Cue integrity | `py scripts/cuecheck.py`: every `W/L/E(line, word)` and `R(shot, key)` used in `src/` exists | `cues OK`. ✅ |
| Types | `npx tsc -p .` | Clean. ✅ |
| Audio mix | `out/audio_preview.wav` (VO placed on the timeline + bed), `ebur128` | −18.8 LUFS pre-master, LRA 3.0. `master.sh` normalises to −16 LUFS / −1.5 dBTP. |
| Synthetic data only | Samples from `src/samples.ts`; fresh anonymous users per capture | ✅ |
| Third-party marks | Scenes and thumbnails | Plain-text product names only. The only logo is Airlock's own. ✅ |

## PENDING RENDER (run after `bash scripts/master.sh`)
`bash scripts/qa.sh` runs all of these and writes `out/qa/*.txt`:
1. **Stills:** `node scripts/stills.mjs && py scripts/sheet.py` → inspect the 20/55/90 % frames of every scene (layout, font loading, no cut-off text, Note pills not colliding with the Kicker/Source line).
2. **Every second:** a 1 fps contact sheet of `out/airlock-film.mp4`. Look especially at transitions (hook night → paper, the Workspace crossfades, the wipe into Decision).
3. **ffprobe:** 1920×1080, 30 fps, yuv420p tv, H.264 High, AAC 48 kHz, duration ≈ 158 s.
4. **blackdetect** (expect none, since the end card holds instead of fading to black), **freezedetect** (≥ 4 s; the end-card hold may show), **silencedetect** (−45 dB, 2 s).
5. **ebur128:** −16 LUFS integrated, true peak ≤ −1.5 dBTP.
6. **ASR on the render:** `py scripts/asr_check.py out/airlock-film.mp4` (should match the audio-preview result).

## Known limitations (stated plainly)
- **Not rendered or watched yet.** The motion design (timing, overlaps, legibility at 1080p) has only been checked by code review and cue and rect checks, not by watching frames.
- **Audio not judged by ear.** Machine checks only: ASR plus loudness. Listen to `out/audio_preview.wav` once before rendering.
- **No on-device footage.** Gemini Nano is "unavailable" on this laptop. The film says so, labels the unfilmed on-device path, and shows no Nano numbers.
- **Synthetic voice.** Whether the hackathon allows AI voiceovers is unconfirmed (the rules pages return 403 to automated fetches). See `YOUTUBE.md`.
- E2E and terminal excerpts are trimmed with "…", and the files they come from are named on screen.

## Render results (2026-11-30, captioned only; the clean version was skipped at the user's request)
| Check | Result |
|---|---|
| ffprobe | H.264 High, 1920×1080, 30 fps, yuv420p **tv**, AAC 48 kHz, 158.1 s ✅ |
| blackdetect / freezedetect (4 s) / silencedetect (−45 dB, 2 s) | none detected ✅ |
| Loudness | −16.1 LUFS integrated, peak −2.1 dBFS, LRA 3.2 ✅ |
| ASR on the render | every line matches; median caption offset +0.039 s over 62 phrases ✅ |
| 1 fps contact sheets (`out/qa/contact_01..05.jpg`), all 159 s viewed | no empty frames or collisions, captions never cover footage, highlights on target. Nit: the last Eval-lab label ("GEMINI NANO + PATTERNS: RUN ON A NANO-CAPABLE MACHINE") is clipped at the right edge of the footage box for ~4 s. |
| File | `out/airlock-film.mp4`, 295 MB; `out/airlock-film.srt` |
