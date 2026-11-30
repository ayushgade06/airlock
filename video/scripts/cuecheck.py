"""Static QA (no render): every W('line','word') / L('line') cue in src/ exists in src/timeline.json,
every R('shot','key') rect exists. py scripts/cuecheck.py"""
import json, pathlib, re, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
tl = json.loads((ROOT / "src/timeline.json").read_text(encoding="utf8"))
rects = json.loads((ROOT / "capture/rects.json").read_text())
for k, v in json.loads((ROOT / "src/rects.extra.json").read_text()).items(): rects.setdefault(k, {}).update(v)
lines = {l["id"]: l for l in tl["lines"]}
bad = 0
for f in (ROOT / "src").rglob("*.tsx"):
    s = f.read_text(encoding="utf8")
    for lid, w in re.findall(r"\bW\('([^']+)',\s*'([^']+)'", s):
        ws = [x["w"].lower().strip(",.?!:;") for x in lines.get(lid, {"words": []})["words"]]
        if w.lower() not in ws: print("MISSING word", f.name, lid, w); bad += 1
    for lid in re.findall(r"\b[LE]\('([^']+)'\)", s):
        if lid not in lines: print("MISSING line", f.name, lid); bad += 1
    for shot, key in re.findall(r"\bR\('([^']+)',\s*'([^']+)'\)", s):
        if not rects.get(shot, {}).get(key): print("MISSING rect", f.name, shot, key); bad += 1
print("cues OK" if not bad else f"{bad} problems"); sys.exit(1 if bad else 0)
