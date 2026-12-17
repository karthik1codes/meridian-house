"""Web-optimize generated GLBs with quadric edge-collapse decimation.

The raw Hunyuan3D geometry-only output is ~0.5-1.2 M triangles / 12-25 MB per
asset.  That is unnecessary for an architectural scene where furniture is seen
from 4-40 m, so each validated raw GLB is archived to
reports/glb_source/<id>.raw.glb and a decimated copy (normals preserved,
quadric edge collapse) is written to public/models/assets/<id>.glb.

Run with the Modly extension venv (has pymeshlab + trimesh):
  /d/modly/extensions/hunyuan3d-mini-fast/venv/Scripts/python.exe scripts/assets/optimize_glbs.py
"""
from __future__ import annotations

import json
import os
import shutil
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pymeshlab
import trimesh

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(Path(__file__).resolve().parent))
from run_queue import REPORT_PATH, ROOT as _ROOT, summarize, validate_glb, write_report  # noqa: E402

RAW_DIR = ROOT / "reports" / "glb_source"

DEFAULT_TARGET = 22000
TARGETS = {
    # hero / large pieces
    "staircase": 16000, "kitchen-counter": 14000, "bookshelf": 12000, "sofa-3seat": 12000,
    "elevator-door": 10000, "refrigerator": 8000, "storage-cabinet": 9000,
    "office-chair": 10000, "executive-chair": 10000, "coffee-machine": 7000,
    # seating (high instance counts - cheaper meshes keep the scene light)
    "visitor-chair": 8000, "meeting-chair": 8000, "cafeteria-chair": 7000, "lounge-chair": 9000,
    # plants
    "indoor-plant-large": 7000, "indoor-plant-small": 6000, "planter-box": 5000,
    # decor / small
    "whiteboard": 6000, "laptop": 4500, "monitor": 4500, "floor-lamp": 4500,
    "pendant-light": 3000, "ceiling-light": 2500, "wall-clock": 3500, "wall-art": 2000,
    "wall-dustbin": 3500, "outdoor-bench": 6000, "water-dispenser": 5000,
    "interior-door": 5000, "column": 2500, "projector": 10000, "printer": 14000,
    # 2026-12 batch: remaining 10 assets
    "conference-table": 12000, "reception-desk": 12000, "workstation-2p": 10000,
    "dining-table": 10000, "office-desk": 8000, "landscape-tree": 8000,
    "glass-partition": 6000, "window-panel": 5000, "water-bottle-station": 5000,
    "desktop-pc": 4000,
}


def replace_retry(src: Path, dst: Path, attempts: int = 12) -> None:
    """os.replace with retries: Windows raises PermissionError while another
    process (dev server, indexer, antivirus) briefly holds the destination."""
    last = None
    for i in range(attempts):
        try:
            os.replace(src, dst)
            return
        except PermissionError as exc:  # pragma: no cover - platform specific
            last = exc
            time.sleep(0.5 * (i + 1))
    raise last


def decimate(src: Path, dst: Path, target_faces: int) -> dict:
    t0 = time.time()
    scene = trimesh.load(src)
    if isinstance(scene, trimesh.Scene):
        geoms = list(scene.geometry.values())
        mesh = trimesh.util.concatenate(geoms) if len(geoms) > 1 else geoms[0]
    else:
        mesh = scene
    v = np.asarray(mesh.vertices, dtype=np.float64)
    f = np.asarray(mesh.faces, dtype=np.int32)
    raw_faces = int(len(f))
    if raw_faces <= target_faces:
        v2, f2 = v, f
    else:
        pm = pymeshlab.Mesh(vertex_matrix=v, face_matrix=f)
        ms = pymeshlab.MeshSet()
        ms.add_mesh(pm)
        ms.meshing_decimation_quadric_edge_collapse(
            targetfacenum=int(target_faces), preservenormal=True, optimalplacement=True,
            planarquadric=True, qualitythr=0.5, preservetopology=False,
        )
        out = ms.current_mesh()
        v2 = np.asarray(out.vertex_matrix(), dtype=np.float64)
        f2 = np.asarray(out.face_matrix(), dtype=np.int32)
    tri = trimesh.Trimesh(vertices=v2, faces=f2, process=False)
    tri.fix_normals(multibody=True)
    tmp = dst.with_suffix(".glb.tmp")
    tri.export(tmp, file_type="glb")
    replace_retry(tmp, dst)
    return {"raw_faces": raw_faces, "target_faces": target_faces, "faces": int(len(f2)),
            "vertices": int(len(v2)), "decimate_s": round(time.time() - t0, 1)}


def save(report: dict) -> None:
    recs = report["assets"].values()
    generated = [r for r in recs if r.get("status") == "generated"]
    report["generated_at"] = datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")
    s = report.get("summary", {})
    s["total_bytes"] = sum(r.get("bytes") or 0 for r in generated)
    s["total_faces"] = sum(r.get("faces") or 0 for r in generated)
    s["total_vertices"] = sum(r.get("vertices") or 0 for r in generated)
    s["raw_total_bytes"] = sum((r.get("raw") or {}).get("bytes") or 0 for r in generated)
    s["raw_total_faces"] = sum((r.get("raw") or {}).get("faces") or 0 for r in generated)
    s["optimized_glbs"] = sum(1 for r in generated if (r.get("optimization") or {}).get("optimized"))
    report["summary"] = s
    tmp = REPORT_PATH.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    replace_retry(tmp, REPORT_PATH)


def main() -> int:
    force = "--force" in sys.argv
    # --no-report: used while the generation queue is still writing the report;
    # decimates GLBs on disk without reading/writing generation-report.json.
    no_report = "--no-report" in sys.argv
    only = [a for a in sys.argv[1:] if not a.startswith("--")]
    if no_report:
        report = {"assets": {}}
        for p in sorted((ROOT / "public" / "models" / "assets").glob("*.glb")):
            report["assets"][p.stem] = {"status": "generated", "output_glb": f"public/models/assets/{p.name}"}
    else:
        report = json.loads(REPORT_PATH.read_text(encoding="utf-8"))
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    done = 0
    for aid, rec in report["assets"].items():
        if rec.get("status") != "generated":
            continue
        if only and aid not in only:
            continue
        pub = ROOT / rec["output_glb"]
        raw = RAW_DIR / f"{aid}.raw.glb"
        if not pub.exists() and not raw.exists():
            print(f"[{aid}] no GLB on disk, skipped")
            continue
        if rec.get("optimization") and rec["optimization"].get("optimized") and pub.exists() and not force:
            # already optimized and shipped file unchanged -> skip
            if pub.stat().st_size == rec.get("bytes") and raw.exists():
                continue
        if no_report and pub.exists() and raw.exists() and pub.stat().st_size < raw.stat().st_size and not force:
            continue  # already decimated in an earlier --no-report pass
        if not raw.exists():
            shutil.copy2(pub, raw)
        target = TARGETS.get(aid, DEFAULT_TARGET)
        stats = decimate(raw, pub, target)
        val = validate_glb(pub)
        raw_val = validate_glb(raw)
        if not val.get("valid"):
            print(f"[{aid}] OPTIMIZED GLB INVALID: {val.get('error')} - restoring raw")
            shutil.copy2(raw, pub)
            continue
        rec["raw"] = {
            "bytes": raw_val.get("bytes"), "vertices": raw_val.get("vertices"),
            "faces": raw_val.get("faces"), "sha256": raw_val.get("sha256"),
            "extent_xyz": raw_val.get("extent_xyz"),
        }
        rec["optimization"] = {"optimized": True, **stats, "method": "pymeshlab quadric edge collapse (preserve normal, optimal placement)",
                               "raw_bytes": raw_val.get("bytes"), "raw_faces": raw_val.get("faces")}
        rec.update(bytes=val["bytes"], vertices=val["vertices"], faces=val["faces"],
                   extent_xyz=val["extent_xyz"], sha256=val.get("sha256"),
                   is_watertight=val.get("is_watertight"), components=val.get("components"),
                   validation=val)
        done += 1
        print(f"[{aid}] {raw_val.get('faces')} -> {val['faces']} faces, {raw_val.get('bytes')} -> {val['bytes']} bytes ({val['bytes'] / max(raw_val.get('bytes') or 1, 1) * 100:.1f}%) ext={val['extent_xyz']}", flush=True)
        if not no_report:
            save(report)
    if no_report:
        print(f"Optimized {done} GLB(s) (no report written).")
        return 0
    report["optimization_note"] = ("Raw Modly geometry-only GLBs are archived under reports/glb_source/<id>.raw.glb; "
                                   "public/models/assets/<id>.glb holds the quadric-decimated copy (normals preserved) "
                                   "used by the site. Raw stats are kept in each asset's `raw` block.")
    save(report)
    print(f"Optimized {done} GLB(s).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
