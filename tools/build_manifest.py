#!/usr/bin/env python3
"""Regenerate documents/manifest.js (the list of documents the viewer shows)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from doclib import rebuild_manifest  # noqa: E402

for e in rebuild_manifest():
    print(e["id"], "-", e["title"])
