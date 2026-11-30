"""Audio-only preview (no video render): every voice line placed at its timeline frame over the music bed.
  py scripts/vo_mix.py   -> out/audio_preview.wav (48 kHz stereo) — listen to it; also feeds asr_check.py"""
import json, pathlib, subprocess, wave
import numpy as np
ROOT = pathlib.Path(__file__).resolve().parent.parent
tl = json.loads((ROOT / "src/timeline.json").read_text(encoding="utf8"))
SR, FPS = 48000, tl["fps"]
def pcm(path):
    raw = subprocess.check_output(["ffmpeg", "-v", "error", "-i", str(path), "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"])
    return np.frombuffer(raw, "<f4").reshape(-1, 2)
mix = pcm(ROOT / "public/audio/bed.wav").copy()
for l in tl["lines"]:
    v = pcm(ROOT / "public" / l["src"]); a = int(l["from"] / FPS * SR); b = min(len(mix), a + len(v))
    mix[a:b] += v[: b - a]
peak = np.abs(mix).max(); mix *= min(1.0, 0.89 / peak)
out = ROOT / "out/audio_preview.wav"; out.parent.mkdir(exist_ok=True)
with wave.open(str(out), "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((np.clip(mix, -1, 1) * 32767).astype("<i2").tobytes())
print(out, f"{len(mix)/SR:.2f}s peak-before-norm {20*np.log10(peak):.1f} dBFS")
