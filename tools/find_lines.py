#!/usr/bin/env python3
"""Print approximate text-line centre y values for a column of a page image.

Usage:
    python3 tools/find_lines.py <image> <x0> <x1> [y0 y1] [--threshold 40]

Use the output to write the "@line y=..." entries of a source file.
Each result is (y, ink density); faint peaks are usually not text.
"""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from segment import InkMap  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument("image")
ap.add_argument("x0", type=int)
ap.add_argument("x1", type=int)
ap.add_argument("y0", type=int, nargs="?", default=0)
ap.add_argument("y1", type=int, nargs="?")
ap.add_argument("--threshold", type=int, default=40)
a = ap.parse_args()
ink = InkMap(a.image, a.threshold)
for y, d in ink.find_lines(a.x0, a.x1, a.y0, a.y1):
    print(y, d)
