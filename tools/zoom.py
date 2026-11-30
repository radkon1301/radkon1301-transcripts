#!/usr/bin/env python3
"""Zoomed, contrast-enhanced crops of words, for reading letter by letter.

Usage:
    python3 tools/zoom.py <id> <word> [<word> ...] [-o out.png] [--scale 4] [--pad 12]
    python3 tools/zoom.py <id> --box x,y,w,h [-o out.png]
    python3 tools/zoom.py <id> --line body:4 [-o out.png]

<word> is either a location "region:line:word" (1-based, e.g. body:4:1) or a
text fragment: every word whose text contains it (case-insensitive) is shown.
All crops are stacked into one image with a label above each, so you can
compare how the same hand writes a letter in different words, e.g.
    python3 tools/zoom.py Franciszek_Skorniewski_1829 lat tym Małżonki body:6:5
Default output: work/zoom.png (work/ is scratch space).
"""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from doclib import ROOT, load_doc  # noqa: E402
from PIL import Image, ImageDraw, ImageFont, ImageOps  # noqa: E402


def find(doc, spec):
    """Yield (label, box) for a location or text fragment."""
    parts = spec.split(":")
    if len(parts) in (2, 3) and all(p.isdigit() for p in parts[1:]):
        reg = next(r for r in doc["regions"] if r["id"] == parts[0])
        ln = reg["lines"][int(parts[1]) - 1]
        words = ln["words"]
        if len(parts) == 2:
            xs = [w["b"] for w in words]
            x0 = min(b[0] for b in xs); y0 = min(b[1] for b in xs)
            x1 = max(b[0] + b[2] for b in xs); y1 = max(b[1] + b[3] for b in xs)
            yield f"{spec}", [x0, y0, x1 - x0, y1 - y0]
        else:
            w = words[int(parts[2]) - 1]
            yield f"{spec} {w['t']}", w["b"]
        return
    q = spec.lower()
    for reg in doc["regions"]:
        for li, ln in enumerate(reg["lines"], 1):
            for wi, w in enumerate(ln["words"], 1):
                if q in w["t"].lower():
                    yield f"{reg['id']}:{li}:{wi} {w['t']}", w["b"]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("id")
    ap.add_argument("words", nargs="*")
    ap.add_argument("--box", action="append", default=[])
    ap.add_argument("--line", action="append", default=[])
    ap.add_argument("-o", "--out", default=os.path.join(ROOT, "work", "zoom.png"))
    ap.add_argument("--scale", type=float, default=4)
    ap.add_argument("--pad", type=int, default=12)
    ap.add_argument("--no-enhance", action="store_true")
    a = ap.parse_args()
    doc = load_doc(a.id)
    im = Image.open(os.path.join(ROOT, doc["image"])).convert("L")
    items = []
    for s in a.words + a.line:
        items += list(find(doc, s))
    for s in a.box:
        items.append(("box " + s, [int(v) for v in s.split(",")]))
    if not items:
        sys.exit("nothing matched")
    try:
        font = ImageFont.truetype("DejaVuSans.ttf", 18)
    except OSError:
        font = ImageFont.load_default()
    tiles = []
    for label, (x, y, w, h) in items:
        p = a.pad
        c = im.crop((max(0, x - p), max(0, y - p), x + w + p, y + h + p))
        if not a.no_enhance:
            c = ImageOps.autocontrast(c, cutoff=1)
        c = c.resize((int(c.width * a.scale), int(c.height * a.scale)), Image.LANCZOS)
        t = Image.new("L", (max(c.width, 300), c.height + 26), 255)
        ImageDraw.Draw(t).text((4, 3), label, fill=0, font=font)
        t.paste(c, (0, 26))
        tiles.append(t)
    W = max(t.width for t in tiles)
    out = Image.new("L", (W, sum(t.height + 6 for t in tiles)), 200)
    y = 0
    for t in tiles:
        out.paste(t, (0, y)); y += t.height + 6
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    out.save(a.out)
    print(a.out, f"({len(tiles)} crops)")


if __name__ == "__main__":
    main()
