#!/usr/bin/env python3
"""Create documents/data/<id>.js from a source transcription file.

Usage:
    python3 tools/build_document.py documents/sources/<id>.txt [--threshold 40] [--force]

The source format is described in CLAUDE.md. Word boxes are detected
automatically (tools/segment.py) unless a word carries {b=x,y,w,h}.
Refuses to overwrite an existing data file unless --force is given, because
the data file may contain edits made in the viewer.
"""
import argparse
import os
import re
import statistics
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from doclib import ROOT, data_path, rebuild_manifest, save_doc  # noqa: E402
from segment import InkMap  # noqa: E402



def parse_token(tok):
    """'word{?note}' / 'word{b=1,2,3,4}' / 'Ks.~J.' -> dict."""
    w = {"t": tok, "b": None, "u": False, "n": ""}
    m = re.match(r"^(.*?)\{([^}]*)\}(.*)$", tok)
    if m:
        w["t"] = m.group(1) + m.group(3)
        for opt in m.group(2).split("|"):
            if opt.startswith("?"):
                w["u"] = True
                w["n"] = opt[1:].strip()
            elif opt.startswith("b="):
                w["b"] = [int(v) for v in opt[2:].split(",")]
    w["t"] = w["t"].replace("~", " ")
    return w


def parse_source(path):
    doc = {"facts": [], "notes": [], "regions": [], "translation": None}
    region = None
    sentence = None
    in_translation = False
    with open(path, encoding="utf-8") as f:
        for raw in f:
            line = raw.rstrip("\n")
            if not line.strip() or line.startswith("#"):
                continue
            if in_translation:
                m = re.match(r"^\[(\w+)\]\s*(.*)$", line)
                if m:
                    doc["translation"]["sentences"].append({"id": m.group(1), "text": m.group(2)})
                continue
            if line.startswith("@"):
                key, _, val = line[1:].partition(" ")
                val = val.strip()
                if key in ("id", "title", "image", "original", "language", "script", "script_pl"):
                    doc[key] = val
                elif key == "fact":
                    k, _, v = val.partition("=")
                    doc["facts"].append({"k": k.strip(), "v": v.strip()})
                elif key == "note":
                    doc["notes"].append(val)
                elif key == "region":
                    rid, label, xr = [p.strip() for p in val.split("|")]
                    x0, x1 = [int(v) for v in xr.split("=")[1].split("-")]
                    region = {"id": rid, "label": label, "x": [x0, x1], "lines": []}
                    doc["regions"].append(region)
                elif key == "line":
                    y = int(val.split("=")[1])
                    region["lines"].append({"y": y, "words": []})
                elif key == "translation":
                    doc["translation"] = {"language": val, "sentences": []}
                    in_translation = True
                continue
            # a text line
            ln = region["lines"][-1]
            for tok in re.findall(r"\S*\{[^}]*\}\S*|\S+", line):
                m = re.match(r"^\|(\w+)\|$", tok)
                if m:
                    sentence = m.group(1)
                    continue
                w = parse_token(tok)
                w["s"] = sentence
                ln["words"].append(w)
    return doc


def detect_boxes(doc, ink, log):
    for reg in doc["regions"]:
        x0, x1 = reg["x"]
        ys = [ln["y"] for ln in reg["lines"]]
        spacing = statistics.median([b - a for a, b in zip(ys, ys[1:])]) if len(ys) > 1 else 70
        spacing = max(36, min(spacing, 80))
        for li, ln in enumerate(reg["lines"]):
            yc = ink.refine_y(x0, x1, ln["y"])
            ln["y"] = yc
            todo = [w for w in ln["words"] if w["b"] is None]
            if not todo:
                continue
            groups = ink.split_words(x0, x1, yc, [max(1, len(w["t"])) for w in ln["words"]])
            if groups is None or len(groups) != len(ln["words"]):
                log.append("%s line %d: could not split into %d words" % (reg["id"], li + 1, len(ln["words"])))
                # fall back: divide the line evenly
                n = len(ln["words"])
                groups = [(x0 + (x1 - x0) * i // n, x0 + (x1 - x0) * (i + 1) // n) for i in range(n)]
            top = int(yc - 0.55 * spacing)
            bot = int(yc + 0.42 * spacing)
            for i, (w, (gs, ge)) in enumerate(zip(ln["words"], groups)):
                if w["b"] is not None:
                    continue
                left_lim = groups[i - 1][1] if i > 0 else x0
                right_lim = groups[i + 1][0] if i + 1 < len(groups) else x1
                xs = max(gs - 8, (gs + left_lim) // 2 if i > 0 else gs - 8)
                xe = min(ge + 8, (ge + right_lim) // 2 if i + 1 < len(groups) else ge + 8)
                w["b"] = [int(xs), max(0, top), int(xe - xs), int(bot - top)]


def link_hyphens(doc):
    """Give a shared group id to a word split across lines ('pier-' + 'wszej')."""
    gid = 0
    for reg in doc["regions"]:
        for a, b in zip(reg["lines"], reg["lines"][1:]):
            if a["words"] and b["words"] and a["words"][-1]["t"].endswith("-"):
                gid += 1
                a["words"][-1]["g"] = gid
                b["words"][0]["g"] = gid


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("source")
    ap.add_argument("--threshold", type=int, default=40)
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()

    doc = parse_source(args.source)
    out = data_path(doc["id"])
    if os.path.exists(out) and not args.force:
        sys.exit("Refusing to overwrite %s (may contain viewer edits). Use --force." % out)
    img = os.path.join(ROOT, doc["image"])
    from PIL import Image
    doc["size"] = list(Image.open(img).size)
    ink = InkMap(img, args.threshold)
    log = []
    detect_boxes(doc, ink, log)
    link_hyphens(doc)
    doc["status"] = {"boxes": "auto-detected; check with tools/overlay.py", "reviewed": False}
    path = save_doc(doc)
    rebuild_manifest()
    n = sum(len(l["words"]) for r in doc["regions"] for l in r["lines"])
    print("Wrote %s (%d words)" % (os.path.relpath(path, ROOT), n))
    for l in log:
        print("WARNING:", l)


if __name__ == "__main__":
    main()
