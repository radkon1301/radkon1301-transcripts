#!/usr/bin/env python3
"""Draw every word box (with its text index) onto the page image, for checking.

Usage:
    python3 tools/overlay.py <id> [out.jpg] [--crop x0,y0,x1,y1] [--scale 1.0]

Default output: work/overlay_<id>.jpg (work/ is scratch space, safe to delete).
Labels are "line.word" within each region; region ids are drawn in the colour key.
"""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from doclib import ROOT, load_doc  # noqa: E402
from PIL import Image, ImageDraw, ImageFont  # noqa: E402

COLORS = ["#e6194b", "#3cb44b", "#4363d8", "#f58231", "#911eb4", "#008080"]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("id")
    ap.add_argument("out", nargs="?")
    ap.add_argument("--crop")
    ap.add_argument("--scale", type=float, default=1.0)
    a = ap.parse_args()
    doc = load_doc(a.id)
    im = Image.open(os.path.join(ROOT, doc["image"])).convert("RGB")
    dr = ImageDraw.Draw(im)
    try:
        font = ImageFont.truetype("DejaVuSans-Bold.ttf", 15)
    except OSError:
        font = ImageFont.load_default()
    for ri, reg in enumerate(doc["regions"]):
        col = COLORS[ri % len(COLORS)]
        for li, ln in enumerate(reg["lines"]):
            for wi, w in enumerate(ln["words"]):
                x, y, ww, hh = w["b"]
                dr.rectangle([x, y, x + ww, y + hh], outline=col, width=2)
                dr.text((x + 2, y + 1), "%d.%d" % (li + 1, wi + 1), fill=col, font=font)
    if a.crop:
        im = im.crop(tuple(int(v) for v in a.crop.split(",")))
    if a.scale != 1:
        im = im.resize((int(im.width * a.scale), int(im.height * a.scale)), Image.LANCZOS)
    out = a.out or os.path.join(ROOT, "work", "overlay_%s.jpg" % a.id)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    im.save(out, quality=90)
    print(out)


if __name__ == "__main__":
    main()
