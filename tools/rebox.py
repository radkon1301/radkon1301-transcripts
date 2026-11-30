#!/usr/bin/env python3
"""Set word boxes along one sloping manuscript line, and check them.

Automatic box detection (build_document.py) uses a level band, so it fails on
lines that slope or carry big flourishes. This tool fits each line's slope from
the ink, cuts the line at the ink gaps into numbered *tiles*, and lets you say
which tiles make up each word. Reading positions off a wide picture is
unreliable (errors of 50-100 px); grouping numbered tiles is not.

Usage:
    # 1. Look at the tiles and the automatic proposal for line 3 of "body":
    python3 tools/rebox.py <id> body 3
    #    -> work/rebox/<id>_body_3_tiles.png   (tiles, numbered)
    #    -> work/rebox/<id>_body_3_words.png   (proposed boxes, one crop per word)
    #    and prints the proposal as a spec, e.g. "0-2 3 4-7 ..."

    # 2. Save boxes from a spec (one item per word, in order):
    python3 tools/rebox.py <id> body 3 --set "0-2 3 4-x812 x815-9 ..."
    #    A-B  = from the start of tile A to the end of tile B
    #    A    = tile A alone
    #    xN   = a pixel x instead of a tile edge (to split inside a tile)

    # 3. Check every word of a document (or of a region/line):
    python3 tools/rebox.py <id> --gallery [body[:3]]
    #    -> work/rebox/<id>_gallery*.png: each word's crop under its text.

Options: --ends yL,yR  force the line's core y at the region's left/right edge
         --up/--down   box extent above/below the line core (default 34/12)
         --band a,b    rows around the core used to find gaps (default -12,6)
         --blank n     a column with <= n ink pixels counts as a gap (default 2)
"""
import argparse
import os
import re
import statistics
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from doclib import ROOT, load_doc, save_doc  # noqa: E402
from segment import InkMap  # noqa: E402
from PIL import Image, ImageDraw, ImageOps  # noqa: E402

OUT = os.path.join(ROOT, "work", "rebox")


def letters(t):
    return max(1, len(re.sub(r"[\s.,:;\-]", "", t)))


class Line:
    """Core line y = a + b*x, fitted from the ink (and the existing boxes)."""

    def __init__(self, ink, reg, li, ends=None):
        self.ink, self.reg, self.li = ink, reg, li
        self.x0, self.x1 = reg["x"]
        ln = reg["lines"][li]
        if ends:
            yl, yr = ends
            self.b = (yr - yl) / float(self.x1 - self.x0)
            self.a = yl - self.b * self.x0
            return
        # first guess: existing boxes (core sits ~11 px under a box centre),
        # else the line's y, level
        pts = [(w["b"][0] + w["b"][2] / 2.0, w["b"][1] + w["b"][3] / 2.0 + 11)
               for w in ln["words"] if w.get("b")]
        if len(pts) >= 2 and max(p[0] for p in pts) - min(p[0] for p in pts) > 200:
            a, b = fit(pts)
        else:
            a, b = ln["y"], 0.0
        # refine: in slices, the densest row near the guess
        for search in (16, 8):
            pts = []
            for sx in range(self.x0, self.x1 - 60, 80):
                ex = min(self.x1, sx + 120)
                y = a + b * (sx + ex) / 2.0
                pts.append(((sx + ex) / 2.0, ink.refine_y(sx, ex, int(round(y)), search)))
            a, b = fit(pts, robust=True)
        self.a, self.b = a, b

    def y(self, x):
        return self.a + self.b * x


def fit(pts, robust=False):
    def ls(p):
        n = len(p)
        mx = sum(x for x, _ in p) / n
        my = sum(y for _, y in p) / n
        sxx = sum((x - mx) ** 2 for x, _ in p) or 1.0
        b = sum((x - mx) * (y - my) for x, y in p) / sxx
        return my - b * mx, b
    a, b = ls(pts)
    if robust and len(pts) > 4:
        res = [abs(y - (a + b * x)) for x, y in pts]
        lim = max(3.0, 2 * statistics.median(res))
        keep = [p for p, r in zip(pts, res) if r <= lim]
        if len(keep) >= 3:
            a, b = ls(keep)
    return a, b


def profile(ink, line, band):
    """Ink count per column along the sloping core band."""
    px = ink.mask.load()
    out = []
    for x in range(line.x0, line.x1):
        c = line.y(x)
        n = 0
        for yy in range(int(round(c + band[0])), int(round(c + band[1])) + 1):
            if 0 <= yy < ink.h and px[x, yy]:
                n += 1
        out.append(n)
    return out


def tiles_of(ink, line, band, blank=2, min_gap=3, max_w=60):
    # columns with only a hairline (<= blank pixels) count as gaps:
    # this hand joins words with thin strokes
    prof = [v if v > blank else 0 for v in profile(ink, line, band)]
    inked = [i for i, v in enumerate(prof) if v]
    if not inked:
        return [], []
    first, last = inked[0], inked[-1] + 1
    cuts, run = [], None   # (centre, width) of each blank run inside the ink
    for i in range(first, last):
        if prof[i] == 0:
            run = i if run is None else run
        else:
            if run is not None and i - run >= min_gap:
                cuts.append(((run + i) // 2, i - run))
            run = None
    # Words that the scribe joins leave no gap at all. Split any tile wider
    # than max_w at its faintest column (gap width 0), so that the tiles form
    # a fine ruler and every word edge is near some tile edge.
    sm = [sum(prof[max(0, i - 2):i + 3]) for i in range(len(prof))]
    edges = [(first, 0)] + list(cuts) + [(last, 0)]
    out = [edges[0]]
    for (a, _), (b, wb) in zip(edges, edges[1:]):
        stack, done = [(a, b)], []
        while stack:
            s, e = stack.pop()
            if e - s <= max_w:
                done.append(e)
                continue
            m = min(range(s + 12, e - 12), key=lambda i: (sm[i], abs(i - (s + e) / 2.0)))
            stack += [(m, e), (s, m)]
        done.sort()
        out += [(x, 0) for x in done[:-1]] + [(b, wb)]
    tiles = [(line.x0 + out[i][0], line.x0 + out[i + 1][0]) for i in range(len(out) - 1)]
    widths = [w for _, w in out[1:-1]]
    return tiles, widths


def propose(tiles, widths, words, lam=0.35):
    """DP: k words over the tiles; prefer wide gaps, widths near letter share."""
    k, m = len(words), len(tiles)
    if m < k:
        return None
    lens = [letters(w["t"]) for w in words]
    span = tiles[-1][1] - tiles[0][0]
    exp = [max(10.0, span * L / float(sum(lens))) for L in lens]
    NEG = float("-inf")
    f = [[NEG] * m for _ in range(k)]
    back = [[-1] * m for _ in range(k)]
    for j in range(k):
        for c in range(j, m - (k - 1 - j)):
            for s in range(j, c + 1):
                if j == 0:
                    if s:
                        continue
                    prev, gap = 0.0, 0.0
                else:
                    prev = f[j - 1][s - 1]
                    if prev == NEG:
                        continue
                    gap = widths[s - 1]
                w = tiles[c][1] - tiles[s][0]
                sc = prev + 2.0 * gap - lam * (w - exp[j]) ** 2 / exp[j]
                if sc > f[j][c]:
                    f[j][c], back[j][c] = sc, s
    if f[k - 1][m - 1] == NEG:
        return None
    groups, c = [], m - 1
    for j in range(k - 1, -1, -1):
        s = back[j][c]
        groups.append((s, c))
        c = s - 1
    return groups[::-1]


def parse_spec(spec, tiles, n):
    items = spec.split()
    if len(items) != n:
        sys.exit("spec has %d items, line has %d words" % (len(items), n))
    spans = []
    for it in items:
        a, _, b = it.partition("-")
        b = b or a

        def edge(tok, start):
            if tok.startswith("x"):
                return int(tok[1:])
            t = tiles[int(tok)]
            return t[0] if start else t[1]
        spans.append((edge(a, True), edge(b, False)))
    return spans


def boxes(line, spans, up, down):
    out = []
    for x0, x1 in spans:
        c = line.y((x0 + x1) / 2.0)
        out.append([int(x0), int(round(c - up)), int(x1 - x0), int(up + down)])
    return out


def flow(cells, width=1200, bg=(205, 225, 205)):
    rows, row, w = [], [], 0
    for c in cells:
        if row and w + c.width > width:
            rows.append(row)
            row, w = [], 0
        row.append(c)
        w += c.width + 4
    if row:
        rows.append(row)
    H = sum(max(c.height for c in r) + 4 for r in rows)
    out = Image.new("RGB", (width, max(H, 1)), bg)
    y = 0
    for r in rows:
        x = 0
        for c in r:
            out.paste(c, (x, y))
            x += c.width + 4
        y += max(c.height for c in r) + 4
    return out


def label_cell(img, text, color=(200, 0, 0)):
    cell = Image.new("RGB", (max(img.width, 8 * len(text) + 6), img.height + 14), "white")
    cell.paste(img, (0, 14))
    ImageDraw.Draw(cell).text((2, 1), text, fill=color)
    return cell


def tiles_image(page, line, tiles, up, down, scale=2):
    cells = []
    for i, (x0, x1) in enumerate(tiles):
        c = line.y((x0 + x1) / 2.0)
        crop = page.crop((x0, int(c - up), x1, int(c + down)))
        crop = crop.resize((max(1, (x1 - x0) * scale), (up + down) * scale))
        cells.append(label_cell(crop.convert("RGB"), str(i)))
    return flow(cells)


def word_cells(page, words, prefix, scale=2, pad=14):
    cells = []
    for i, w in enumerate(words):
        if not w.get("b"):
            continue
        x, y, bw, bh = w["b"]
        crop = page.crop((x - pad, y - 4, x + bw + pad, y + bh + 4)).convert("RGB")
        crop = crop.resize((crop.width * scale, crop.height * scale))
        d = ImageDraw.Draw(crop)
        for xx in (pad * scale, (pad + bw) * scale):
            d.line([(xx, 0), (xx, crop.height)], fill=(230, 0, 0), width=2)
        cells.append(label_cell(crop, "%s%d %s" % (prefix, i + 1, w["t"]), (0, 0, 180)))
    return cells


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("id")
    ap.add_argument("region", nargs="?")
    ap.add_argument("line", nargs="?", type=int)
    ap.add_argument("--set")
    ap.add_argument("--gallery", nargs="?", const="")
    ap.add_argument("--ends")
    ap.add_argument("--up", type=int, default=34)
    ap.add_argument("--down", type=int, default=12)
    ap.add_argument("--band", default="-12,6")
    ap.add_argument("--blank", type=int, default=2)
    a = ap.parse_args()
    doc = load_doc(a.id)
    img_path = os.path.join(ROOT, doc["image"])
    page = ImageOps.autocontrast(Image.open(img_path).convert("L"), cutoff=1)
    os.makedirs(OUT, exist_ok=True)

    if a.gallery is not None:
        want = a.gallery or a.region or ""
        rid, _, lno = want.partition(":")
        cells = []
        for reg in doc["regions"]:
            if rid and reg["id"] != rid:
                continue
            for li, ln in enumerate(reg["lines"]):
                if lno and li + 1 != int(lno):
                    continue
                cells += word_cells(page, ln["words"], "%s %d." % (reg["id"], li + 1))
        name = "_".join(p for p in (a.id, "gallery", rid, lno) if p)
        # split long galleries into pages
        per = 40
        for p in range(0, len(cells), per):
            out = os.path.join(OUT, "%s_%d.png" % (name, p // per + 1))
            flow(cells[p:p + per]).save(out)
            print(out)
        return

    if not a.region or not a.line:
        ap.error("give <region> <line>, or --gallery")
    reg = next(r for r in doc["regions"] if r["id"] == a.region)
    ln = reg["lines"][a.line - 1]
    ink = InkMap(img_path)
    ends = [float(v) for v in a.ends.split(",")] if a.ends else None
    line = Line(ink, reg, a.line - 1, ends)
    band = [int(v) for v in a.band.split(",")]
    tiles, widths = tiles_of(ink, line, band, a.blank)
    base = os.path.join(OUT, "%s_%s_%d" % (a.id, a.region, a.line))
    print("line core y: %.0f at x=%d, %.0f at x=%d" % (line.y(line.x0), line.x0, line.y(line.x1), line.x1))
    print("words (%d): %s" % (len(ln["words"]), " | ".join(w["t"] for w in ln["words"])))
    print("tiles (%d): %s" % (len(tiles), " ".join("%d:%d-%d" % (i, t[0], t[1]) for i, t in enumerate(tiles))))
    tiles_image(page, line, tiles, a.up, a.down).save(base + "_tiles.png")
    print(base + "_tiles.png")

    if a.set:
        spans = parse_spec(a.set, tiles, len(ln["words"]))
        for w, b in zip(ln["words"], boxes(line, spans, a.up, a.down)):
            w["b"] = b
        save_doc(doc)
        print("saved %d boxes" % len(spans))
    else:
        g = propose(tiles, widths, ln["words"])
        if g is None:
            print("no proposal (fewer tiles than words)")
            return
        spec = " ".join(str(s) if s == c else "%d-%d" % (s, c) for s, c in g)
        print("proposal: " + spec)
        spans = [(tiles[s][0], tiles[c][1]) for s, c in g]
        prop = [dict(w, b=b) for w, b in zip(ln["words"], boxes(line, spans, a.up, a.down))]
        flow(word_cells(page, prop, "")).save(base + "_words.png")
        print(base + "_words.png")
        return
    flow(word_cells(page, ln["words"], "")).save(base + "_words.png")
    print(base + "_words.png")


if __name__ == "__main__":
    main()
