"""Word box detection for handwritten lines (Pillow only, no numpy).

Approach:
  1. Ink mask = (blurred page background) - (pixel) > threshold. This removes
     uneven paper tone and faint ruling lines.
  2. For a text line with known approximate centre y and known word count k,
     refine y to the densest row nearby, take a thin "core" band around it
     (the x-height zone, which neighbouring ascenders/descenders rarely reach),
     project ink onto the x axis and split at the k-1 widest gaps.
  3. Each word box spans its x-extent and a vertical band around the line.

The result is a starting point: always check it with tools/overlay.py and fix
individual boxes (in the viewer's Edit mode or with {b=x,y,w,h} in a source).
"""
from PIL import Image, ImageChops, ImageFilter


class InkMap:
    def __init__(self, image_path, threshold=40):
        gray = Image.open(image_path).convert("L")
        bg = gray.filter(ImageFilter.MaxFilter(15)).filter(ImageFilter.BoxBlur(20))
        diff = ImageChops.subtract(bg, gray)
        self.mask = diff.point(lambda v: 255 if v > threshold else 0)
        self.w, self.h = self.mask.size

    def _flat(self, im):
        try:
            return list(im.get_flattened_data())
        except AttributeError:
            return list(im.getdata())

    def row_profile(self, x0, x1, y0=0, y1=None):
        y1 = self.h if y1 is None else y1
        c = self.mask.crop((x0, y0, x1, y1)).resize((1, y1 - y0), Image.BOX)
        return [v / 255 * (x1 - x0) for v in self._flat(c)]

    def col_profile(self, x0, x1, y0, y1):
        c = self.mask.crop((x0, y0, x1, y1)).resize((x1 - x0, 1), Image.BOX)
        return [v / 255 * (y1 - y0) for v in self._flat(c)]

    def find_lines(self, x0, x1, y0=0, y1=None, min_gap=30, rel=0.25):
        prof = self.row_profile(x0, x1, y0, y1)
        k = 7
        s = [sum(prof[max(0, i - k):i + k + 1]) / (2 * k + 1) for i in range(len(prof))]
        mx = max(s) or 1
        peaks = [i for i in range(1, len(s) - 1)
                 if s[i] >= s[i - 1] and s[i] > s[i + 1] and s[i] > mx * rel]
        out = []
        for p in peaks:
            if out and p - out[-1] < min_gap:
                if s[p] > s[out[-1]]:
                    out[-1] = p
            else:
                out.append(p)
        return [(p + y0, round(s[p], 1)) for p in out]

    def refine_y(self, x0, x1, y, search=18):
        y0, y1 = max(0, y - search - 7), min(self.h, y + search + 8)
        prof = self.row_profile(x0, x1, y0, y1)
        k = 5
        best, by = -1, y
        for i in range(len(prof)):
            v = sum(prof[max(0, i - k):i + k + 1])
            yy = i + y0
            if abs(yy - y) <= search and v > best:
                best, by = v, yy
        return by

    def split_words(self, x0, x1, yc, lengths, core=11, min_ink=0.5, lam=0.35):
        """Return one (xs, xe) range per word for a line centred at yc.

        lengths: expected relative width of each word (e.g. its letter count).
        Cuts are chosen by dynamic programming: prefer wide gaps between ink
        runs, while keeping each word's width close to its share of the line.
        """
        k = len(lengths)
        prof = self.col_profile(x0, x1, max(0, yc - core), min(self.h, yc + core))
        runs, start = [], None
        for i, v in enumerate(prof):
            if v >= min_ink and start is None:
                start = i
            elif v < min_ink and start is not None:
                runs.append([start, i])
                start = None
        if start is not None:
            runs.append([start, len(prof)])
        runs = [r for r in runs if r[1] - r[0] >= 2]  # drop specks
        m = len(runs)
        if m < k or k == 0:
            return None
        span = runs[-1][1] - runs[0][0]
        tot = float(sum(lengths))
        exp = [max(12.0, span * 0.88 * L / tot) for L in lengths]
        NEG = float("-inf")
        # f[j][c]: best score placing words 0..j with word j ending at run c
        f = [[NEG] * m for _ in range(k)]
        back = [[-1] * m for _ in range(k)]
        for j in range(k):
            for c in range(j, m - (k - 1 - j)):
                best, arg = NEG, -1
                s_lo = j  # word j starts at run s, s >= j
                s_hi = c
                for s in range(s_lo, s_hi + 1):
                    if j == 0:
                        if s != 0:
                            continue
                        prev, gap = 0.0, 0.0
                    else:
                        prev = f[j - 1][s - 1]
                        if prev == NEG:
                            continue
                        gap = runs[s][0] - runs[s - 1][1]
                    w = runs[c][1] - runs[s][0]
                    dev = (w - exp[j]) ** 2 / exp[j]
                    sc = prev + gap - lam * dev
                    if sc > best:
                        best, arg = sc, s
                f[j][c], back[j][c] = best, arg
        if f[k - 1][m - 1] == NEG:
            return None
        groups, c = [], m - 1
        for j in range(k - 1, -1, -1):
            s = back[j][c]
            groups.append((x0 + runs[s][0], x0 + runs[c][1]))
            c = s - 1
        return groups[::-1]
