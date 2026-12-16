"""Reference QC + clean-crop derivation for the Meridian House Modly pack.

The supplied pack's catalogue-tile references are 1024x1024 PNGs in which the
actual object occupies only ~12-17% of the frame and a coloured number badge
is burned in.  This script:

  1. Measures every reference (object bbox, coverage, detected badge blobs).
  2. Classifies each asset using the manual QC verdicts recorded below.
  3. For single-object tiles, derives a clean reference in
     reports/derived_references/<id>.png:
        - badge components painted out with the local background colour
        - tight square crop around the object (6% padding)
        - upscaled to 1024 with LANCZOS (no generative upscaling)
     The original pack is never modified.

Never fed to Modly silently: every derived image is flagged in
reports/reference_qc.json and reports/generation-report.json.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[2]
PACK = ROOT / "5floor_office_modly_modly_reference_pack"
REF_DIR = PACK / "reference_images"
OUT_DIR = ROOT / "reports" / "derived_references"
QC_PATH = ROOT / "reports" / "reference_qc.json"

# Manual QC verdicts from visual inspection of all 41 PNGs (contact sheets +
# 1:1 native crops).  Anything not listed here defaults to "derived".
CLEAN = {"office-chair"}
MULTI_OBJECT = {
    "conference-table": "table + 8 chairs + plants in one tile",
    "desktop-pc": "PC tower + monitor + keyboard + mouse (multi-object set)",
    "dining-table": "table + 4 chairs + plant",
    "glass-partition": "full glass meeting room with furniture inside",
    "office-desk": "desk + laptop + plants + accessories",
    "reception-desk": "reception counter + monitor + plant",
    "workstation-2p": "two desks + chairs + monitors + drawers",
    "window-panel": "window frame with embedded cityscape photo",
}
UNUSABLE = {
    "landscape-tree": "wrong tile: shows a pendant light with UI caption '39 pendant-light.png' / 'Ready for Sequin...'",
}
MISSING = {"water-bottle-station": "no PNG exists on disk"}


def find_badges(a: np.ndarray):
    """Locate burned-in number badges: compact purple / amber / grey pills with white text.

    The catalogue badges use three fills: purple ~ (160-180, 50-70, 210-230),
    amber ~ (240-255, 165-200, 0-20) and neutral grey ~ (105-135).  Every badge
    is a rounded pill 26-62 px wide, 15-32 px tall with white numerals inside,
    so candidates are filtered by pill geometry and white-text fraction.  This
    keeps them separate from object pixels (orange fabric, steel appliances ...).
    """
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    white = (r > 222) & (g > 222) & (b > 222)
    classes = {
        "purple": (r > 120) & (r < 205) & (g < 110) & (b > 170),
        "amber": (r > 228) & (g > 140) & (g < 220) & (b < 90),
        "grey": (np.abs(r - g) < 10) & (np.abs(g - b) < 14) & (r >= 78) & (r <= 155),
    }
    badges = []
    for cls, raw in classes.items():
        # Bridge the white numerals so the pill becomes one solid blob.
        cand = ndimage.binary_closing(raw, structure=np.ones((7, 7)), iterations=2)
        cand = ndimage.binary_opening(cand, structure=np.ones((2, 2)))
        lab, n = ndimage.label(cand)
        for i in range(1, n + 1):
            m = lab == i
            area = int(m.sum())
            if area < 200:
                continue
            ys, xs = np.where(m)
            x0, y0, x1, y1 = int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1
            w, h = x1 - x0, y1 - y0
            if not (24 <= w <= 72 and 14 <= h <= 60):
                continue
            if area / float(w * h) < 0.30:
                continue
            # Badges are consistently 38-43 px wide x 22-24 px tall; when a badge
            # touches a similarly coloured object the blob grows past that size,
            # so clamp to the pill anchored at the blob's top-left corner.
            pw, ph = min(w, 45), min(h, 26)
            text_frac = float(white[y0:y0 + ph, x0:x0 + pw].mean())
            if not (0.04 <= text_frac <= 0.6):
                continue
            box = np.zeros_like(m)
            box[y0:y0 + ph, x0:x0 + pw] = True
            pill = ndimage.binary_closing(m, structure=np.ones((5, 5))) & box
            full = ndimage.binary_fill_holes(pill | (white & box))
            badges.append({"mask": full, "bbox": [x0, y0, x0 + pw, y0 + ph], "area": int(full.sum()), "class": cls})
    return badges


def analyse(path: Path):
    im = Image.open(path).convert("RGB")
    a = np.asarray(im).astype(np.int16)
    h, w, _ = a.shape
    border = np.concatenate([a[0:6].reshape(-1, 3), a[-6:].reshape(-1, 3),
                             a[:, 0:6].reshape(-1, 3), a[:, -6:].reshape(-1, 3)])
    bg = np.median(border, axis=0)
    diff = np.abs(a - bg).sum(2)
    mask = diff > 34
    mask = ndimage.binary_opening(mask, structure=np.ones((2, 2)))

    all_badges = find_badges(a)
    base_mask = mask

    def cluster_for(badges):
        badge_mask = np.zeros((h, w), dtype=bool)
        for bd in badges:
            badge_mask |= ndimage.binary_dilation(bd["mask"], iterations=2)
        m2 = base_mask & ~badge_mask
        lab, n = ndimage.label(m2)
        comps = []
        for i in range(1, n + 1):
            m = lab == i
            area = int(m.sum())
            if area < 40:
                continue
            ys, xs = np.where(m)
            comps.append({"i": i, "area": area, "bbox": [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1]})
        if not comps:
            return comps, []
        largest = max(comps, key=lambda c: c["area"])
        lx0, ly0, lx1, ly1 = largest["bbox"]
        pad = 0.22 * max(lx1 - lx0, ly1 - ly0)
        cluster = [largest]
        for c in comps:
            if c is largest:
                continue
            x0, y0, x1, y1 = c["bbox"]
            if x1 >= lx0 - pad and x0 <= lx1 + pad and y1 >= ly0 - pad and y0 <= ly1 + pad:
                cluster.append(c)
            elif c["area"] > 0.35 * largest["area"]:
                cluster.append(c)  # large detached object -> multi-object signal
        return comps, cluster

    badges = all_badges
    comps, cluster = cluster_for(badges)
    if not cluster:
        return im, None, {"error": "no object component"}
    # keep only badges that sit above-left of the object cluster centre
    cx0 = (min(c["bbox"][0] for c in cluster) + max(c["bbox"][2] for c in cluster)) / 2
    cy0 = (min(c["bbox"][1] for c in cluster) + max(c["bbox"][3] for c in cluster)) / 2
    kept = [bd for bd in badges if (bd["bbox"][0] + bd["bbox"][2]) / 2 < cx0 and (bd["bbox"][1] + bd["bbox"][3]) / 2 < cy0]
    if len(kept) != len(badges):
        badges = kept
        comps, cluster = cluster_for(badges)
    badge_boxes = [b["bbox"] for b in badges]

    xs0 = min(c["bbox"][0] for c in cluster)
    ys0 = min(c["bbox"][1] for c in cluster)
    xs1 = max(c["bbox"][2] for c in cluster)
    ys1 = max(c["bbox"][3] for c in cluster)
    info = {
        "width": w, "height": h,
        "object_bbox": [xs0, ys0, xs1, ys1],
        "object_px": [xs1 - xs0, ys1 - ys0],
        "frame_coverage_pct": round(100.0 * (xs1 - xs0) * (ys1 - ys0) / (w * h), 1),
        "object_width_pct": round(100.0 * (xs1 - xs0) / w, 1),
        "badges": badge_boxes,
        "components": len(comps),
        "cluster_components": len(cluster),
    }
    return im, (a, bg, badges), info


def derive(im: Image.Image, a: np.ndarray, bg: np.ndarray, badges, bbox):
    x0, y0, x1, y1 = bbox
    work = a.copy()
    for b in badges:
        m = ndimage.binary_dilation(b["mask"], iterations=1)
        # fill badge pixels with local background colour
        work[m] = bg.astype(np.int16)
    work_im = Image.fromarray(np.clip(work, 0, 255).astype(np.uint8))
    cx, cy = (x0 + x1) / 2.0, (y0 + y1) / 2.0
    side = max(x1 - x0, y1 - y0) * 1.14
    sx0, sy0 = int(cx - side / 2), int(cy - side / 2)
    sx1, sy1 = int(cx + side / 2), int(cy + side / 2)
    canvas = Image.new("RGB", (sx1 - sx0, sy1 - sy0), tuple(int(v) for v in bg))
    canvas.paste(work_im.crop((sx0, sy0, sx1, sy1)), (0, 0))
    out = canvas.resize((1024, 1024), Image.LANCZOS)
    # very mild unsharp to offset LANCZOS softness (no generative upscaling)
    out = out.filter(ImageFilter.UnsharpMask(radius=2, percent=45, threshold=2))
    return out


def main():
    manifest = json.loads((PACK / "manifests" / "assets_manifest.json").read_text(encoding="utf-8"))
    assets = manifest["assets"]
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    report = {"pack": str(PACK.relative_to(ROOT)), "assets": {}, "extras": {}}
    only = set(sys.argv[1:]) or None

    ids = [a["id"] for a in assets] + sorted(p.stem for p in REF_DIR.glob("*.png") if p.stem not in {a["id"] for a in assets})
    for aid in ids:
        if only and aid not in only:
            continue
        path = REF_DIR / f"{aid}.png"
        rec = {"id": aid}
        if not path.exists():
            rec.update({"verdict": "missing", "note": MISSING.get(aid, "reference PNG not found")})
        else:
            im, det, info = analyse(path)
            rec.update(info)
            if aid in CLEAN:
                rec.update({"verdict": "clean", "note": "native single-object render, no badge, object fills frame"})
            elif aid in UNUSABLE:
                rec.update({"verdict": "flagged_unusable", "note": UNUSABLE[aid]})
            elif aid in MULTI_OBJECT:
                rec.update({"verdict": "flagged_multi_object", "note": MULTI_OBJECT[aid]})
            else:
                a, bg, badges = det
                bbox = info["object_bbox"]
                out = derive(im, a, bg, badges, bbox)
                out_path = OUT_DIR / f"{aid}.png"
                out.save(out_path)
                rec.update({
                    "verdict": "flagged_derived",
                    "note": "catalogue tile: object only ~%dpx wide at native res, upscaled; badge(s) %s removed; tight crop derived"
                            % (info["object_px"][0], info["badges"] or "none"),
                    "derived_path": str(out_path.relative_to(ROOT)).replace("\\", "/"),
                })
        (report["assets"] if aid in {a["id"] for a in assets} else report["extras"])[aid] = rec

    # preserve extras accumulated from previous partial runs
    if only and QC_PATH.exists():
        old = json.loads(QC_PATH.read_text(encoding="utf-8"))
        for sec in ("assets", "extras"):
            old.setdefault(sec, {}).update(report.get(sec, {}))
            report[sec] = old[sec]
    QC_PATH.write_text(json.dumps(report, indent=2), encoding="utf-8")

    from collections import Counter
    c = Counter(v["verdict"] for v in report["assets"].values())
    print("verdicts (manifest assets):", dict(c))
    for aid, v in report["assets"].items():
        if v["verdict"] in ("flagged_multi_object", "flagged_unusable", "missing"):
            print(f"  {v['verdict']:22} {aid}: {v['note']}")
    print("extras:", {k: v["verdict"] for k, v in report["extras"].items()})


if __name__ == "__main__":
    main()
