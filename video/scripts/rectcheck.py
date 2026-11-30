"""QA without rendering: draw every captured/derived highlight rect on its screenshot.
  py scripts/rectcheck.py  -> out/qa/rects_sheet.jpg"""
import json, pathlib
from PIL import Image, ImageDraw
ROOT = pathlib.Path(__file__).resolve().parent.parent
rects = json.loads((ROOT / "capture/rects.json").read_text())
extra = json.loads((ROOT / "src/rects.extra.json").read_text()) if (ROOT / "src/rects.extra.json").exists() else {}
for k, v in extra.items():
    rects.setdefault(k, {}).update(v)
tiles = []
for shot, d in rects.items():
    im = Image.open(ROOT / f"public/shots/{shot}.png").convert("RGB").resize((1440, 900))
    dr = ImageDraw.Draw(im)
    for k, r in d.items():
        if not r: continue
        x, y, w, h = r
        dr.rectangle([x, y, x + w, y + h], outline=(230, 30, 30), width=3)
        dr.text((x + 4, y + 2), k, fill=(230, 30, 30))
    dr.text((10, 880), shot, fill=(0, 0, 0))
    tiles.append(im.resize((720, 450)))
cols = 3; rows = (len(tiles) + cols - 1) // cols
sheet = Image.new("RGB", (cols * 720, rows * 450), "white")
for i, t in enumerate(tiles):
    sheet.paste(t, ((i % cols) * 720, (i // cols) * 450))
out = ROOT / "out/qa/rects_sheet.jpg"; out.parent.mkdir(parents=True, exist_ok=True)
sheet.save(out, quality=85); print(out)
