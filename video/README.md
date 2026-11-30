# Airlock: demo film (Remotion)

2:38 product film for the #BuildHybridAI 2026 submission. The story is one real decision: *the on-device model is the bouncer, not the backup.* It uses real footage of the live app (synthetic samples, Lite shield) and the Ava voice.

> **Not rendered yet.** Everything up to the render is built and checked (see `QA_REPORT.md`). Render on your side with the commands below.

## Files
| Path | What |
|---|---|
| `out/airlock-film.mp4` | **Captioned** film (made by `master.sh`) |
| `out/airlock-film-clean.mp4` | Clean film, no burned-in captions (made by `master.sh`) |
| `out/airlock-film.srt` / `captions/film.srt` | English subtitles, timed from the voice engine's word boundaries |
| `out/audio_preview.wav` | Voice + music mix already built. **Listen to this before rendering.** |
| `VOICEOVER_SCRIPT.md` | Every line with its timestamp and fact source |
| `PRODUCTION_PLAN.md` | Scene-by-scene plan, rubric mapping, honesty notes |
| `QA_REPORT.md` | Checks done, checks pending the render, known limitations |
| `YOUTUBE.md` | Title, description (live URL + repo), 3 thumbnail options, **the AI-voice risk to clear first** |
| `src/` | Remotion source: `scenes/*.tsx` (Hook, Workspace, Ledger, Offline, Decision, Proof, Close), `ui.tsx` primitives, `theme.ts` (Airlock tokens), `Thumb.tsx` |
| `narration.json` | The narration (single source of timing) |
| `public/shots/` | Real screenshots of the live app (1440×900 @2x) · `capture/` page text, DOM rects, wire, App Check replay and test output |

## Render (on a machine with free RAM)
```bash
cd video
npm install                       # once
npx remotion studio               # optional: scrub the film in the browser (lighter than rendering)
bash scripts/master.sh            # captioned + clean + SRT -> out/  (CONCURRENCY=4 for speed; default 1 for low memory)
bash scripts/qa.sh                # ffprobe, black/freeze/silence, loudness, 1 fps contact sheets, ASR on the render
npx remotion still Thumb1 out/thumb-1.png   # Thumb2 / Thumb3 likewise
```
With concurrency 1, expect roughly 30–60 min per version on a laptop. `CLEAN=0` renders the captioned version only.

## Rebuild from scratch
```bash
node scripts/capture.mjs          # re-capture the live app (Playwright + local Chrome; makes ONE real cloud call)
py scripts/voiceover.py           # narration.json -> public/vo/*.mp3 (Ava), src/timeline.json, captions/film.srt
py scripts/audio.py               # public/audio/bed.wav: original music + SFX, ducked under the voice
py scripts/vo_mix.py              # out/audio_preview.wav
py scripts/cuecheck.py && npx tsc -p . && py scripts/rectcheck.py   # static QA (no render)
```
After editing a line in `narration.json`, re-run `voiceover.py`, `audio.py` and `cuecheck.py`. Visuals are cued on spoken words, so they re-time automatically.

## Credits and licences
- Footage: Airlock (Apache-2.0), the live app with synthetic sample data only.
- Fonts: IBM Plex Sans / Mono (SIL Open Font License, `public/fonts/OFL.txt`).
- Voice: Microsoft Edge neural TTS `en-US-AvaMultilingualNeural` via `edge-tts`. Synthetic voice; see `YOUTUBE.md`.
- Music and SFX: original, synthesised by `scripts/audio.py`. No samples or licensed tracks.
- Built with Remotion 4 (check Remotion's licence terms for your use: free for individuals and small teams).
