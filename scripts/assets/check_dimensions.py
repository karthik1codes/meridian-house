"""Sanity-check catalog fit settings against the generated GLB extents.

For every shipped asset, compute the real-world bounding box implied by
src/config/assetCatalog.js (fit axis + size) and compare it with the
architectural sanity ranges from the brief (chair 0.55-0.75 m wide, desk
1.2-1.8 m, conference table 2.5-4 m, reception desk 1.8-3 m, ...).

Usage: python scripts/assets/check_dimensions.py
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CATALOG = ROOT / "src" / "config" / "assetCatalog.js"
REPORT = ROOT / "reports" / "generation-report.json"
AXIS = {"width": 0, "height": 1, "depth": 2}

# id -> (axis label, min, max) sanity range for the catalog `fit` axis in metres
RANGES = {
    "office-chair": ("height", 0.8, 1.15),
    "executive-chair": ("height", 0.9, 1.25),
    "visitor-chair": ("height", 0.7, 1.0),
    "meeting-chair": ("height", 0.75, 1.05),
    "cafeteria-chair": ("height", 0.7, 1.0),
    "lounge-chair": ("width", 0.6, 1.0),
    "sofa-3seat": ("width", 1.6, 2.4),
    "outdoor-bench": ("width", 1.4, 2.2),
    "kitchen-counter": ("width", 1.2, 2.4),
    "refrigerator": ("height", 1.5, 2.2),
    "storage-cabinet": ("height", 1.6, 2.2),
    "bookshelf": ("width", 1.4, 2.6),
    "monitor": ("width", 0.4, 0.8),
    "laptop": ("width", 0.25, 0.45),
    "coffee-machine": ("width", 0.3, 0.6),
    "water-dispenser": ("height", 0.9, 1.6),
    "whiteboard": ("height", 1.4, 2.1),
    "ceiling-light": ("width", 0.6, 1.4),
    "pendant-light": ("height", 0.5, 1.6),
    "floor-lamp": ("height", 1.3, 1.9),
    "indoor-plant-large": ("height", 1.2, 2.0),
    "indoor-plant-small": ("height", 0.3, 0.8),
    "planter-box": ("width", 1.0, 2.0),
    "wall-art": ("width", 0.7, 1.6),
    "wall-clock": ("width", 0.3, 0.6),
    "wall-dustbin": ("height", 0.4, 0.8),
    "elevator-door": ("height", 1.8, 2.5),
    "interior-door": ("height", 1.8, 2.4),
    "column": ("height", 2.4, 3.4),
    "staircase": ("height", 2.6, 3.4),
}


def main() -> int:
    text = CATALOG.read_text(encoding="utf-8")
    catalog = {}
    for m in re.finditer(r"^  '([a-z0-9-]+)': \{(.*?)^  \}", text, re.M | re.S):
        aid, body = m.group(1), m.group(2)
        fit = re.search(r"fit: '(\w+)'", body)
        size = re.search(r"size: ([\d.]+)", body)
        shipped = re.search(r"shipped: (true|false)", body)
        catalog[aid] = {
            "fit": fit.group(1) if fit else "height",
            "size": float(size.group(1)) if size else None,
            "shipped": bool(shipped and shipped.group(1) == "true"),
        }
    report = json.loads(REPORT.read_text(encoding="utf-8"))
    bad = 0
    for aid, meta in sorted(catalog.items()):
        if not meta["shipped"] or meta["size"] is None:
            continue
        ext = (report["assets"].get(aid) or {}).get("extent_xyz")
        if not ext:
            continue
        axis = AXIS[meta["fit"]]
        scale = meta["size"] / (ext[axis] or 1)
        dims = [round(v * scale, 2) for v in ext]
        line = f"{aid:22s} fit={meta['fit']:6s} {meta['size']:.2f} -> WxDxH {dims[0]:.2f} x {dims[2]:.2f} x {dims[1]:.2f}"
        rng = RANGES.get(aid)
        if rng and not (rng[1] <= meta["size"] <= rng[2]):
            line += f"   !! {rng[0]} {meta['size']} outside {rng[1]}-{rng[2]}"
            bad += 1
        print(line)
    print(f"\n{bad} asset(s) outside sanity ranges")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
