"""Validate a generated GLB and render an orthographic preview sheet.

Usage:  python scripts/assets/preview_glb.py <asset-id> [<asset-id> ...]

Writes reports/previews/<id>.png (three views: +Z front, +X side, 3/4) and
prints a JSON validation record (verts, faces, bbox, extent, watertightness,
connected components, vertex-colour presence).
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import trimesh
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
ASSET_DIR = ROOT / "public" / "models" / "assets"
PREVIEW_DIR = ROOT / "reports" / "previews"


def rasterize(v: np.ndarray, f: np.ndarray, color: np.ndarray, cam: np.ndarray, size: int = 420):
    """Tiny z-buffer triangle rasteriser with flat shading."""
    c = (v - v.mean(0)) @ cam.T  # camera space
    # orthographic projection: x right, y up, z toward viewer
    mn, mx = c.min(0), c.max(0)
    span = max(mx[0] - mn[0], mx[1] - mn[1]) * 1.12 + 1e-9
    scale = (size - 24) / span
    cx = (mn[0] + mx[0]) / 2
    cy = (mn[1] + mx[1]) / 2
    px = (c[:, 0] - cx) * scale + size / 2
    py = size / 2 - (c[:, 1] - cy) * scale
    pz = c[:, 2]

    tri = f
    n = np.cross(v[tri[:, 1]] - v[tri[:, 0]], v[tri[:, 2]] - v[tri[:, 0]])
    nl = np.linalg.norm(n, axis=1) + 1e-12
    n = n / nl[:, None]
    # face normal in camera space (cam is orthonormal rows)
    nc = n @ cam.T
    # two-sided lighting, light from upper-left-front
    light = np.array([-0.35, 0.55, 0.76])
    light = light / np.linalg.norm(light)
    shade = np.clip(np.abs(nc @ light) * 0.75 + 0.3, 0, 1)
    base = color[tri].mean(1) if color is not None else np.full((len(tri), 3), 0.72)
    col = np.clip(base * shade[:, None] + 0.06, 0, 1)

    img = np.ones((size, size, 3), dtype=np.float32) * 0.94
    zbuf = np.full((size, size), -1e9, dtype=np.float32)
    x0 = np.clip(np.floor(px[tri].min(1)).astype(int), 0, size - 1)
    x1 = np.clip(np.ceil(px[tri].max(1)).astype(int), 0, size - 1)
    y0 = np.clip(np.floor(py[tri].min(1)).astype(int), 0, size - 1)
    y1 = np.clip(np.ceil(py[tri].max(1)).astype(int), 0, size - 1)
    # skip degenerate / tiny bboxes far off screen
    ax, ay = px[tri[:, 0]], py[tri[:, 0]]
    bx, by = px[tri[:, 1]], py[tri[:, 1]]
    cx_, cy_ = px[tri[:, 2]], py[tri[:, 2]]
    area = (bx - ax) * (cy_ - ay) - (cx_ - ax) * (by - ay)
    vis = np.abs(area) > 0.02
    order = np.argsort(pz[tri].mean(1))  # paint back-to-front; z-test keeps it exact
    for i in order:
        if not vis[i]:
            continue
        xa, xb, ya, yb = x0[i], x1[i], y0[i], y1[i]
        if xb < xa or yb < ya:
            continue
        xs = np.arange(xa, xb + 1) + 0.5
        ys = np.arange(ya, yb + 1) + 0.5
        gx, gy = np.meshgrid(xs, ys)
        d = area[i]
        w0 = ((by[i] - cy_[i]) * (gx - cx_[i]) + (cx_[i] - bx[i]) * (gy - cy_[i])) / d
        w1 = ((cy_[i] - ay[i]) * (gx - cx_[i]) + (ax[i] - cx_[i]) * (gy - cy_[i])) / d
        w2 = 1.0 - w0 - w1
        inside = (w0 >= 0) & (w1 >= 0) & (w2 >= 0)
        if not inside.any():
            continue
        z = w0 * pz[tri[i, 0]] + w1 * pz[tri[i, 1]] + w2 * pz[tri[i, 2]]
        sub = zbuf[ya:yb + 1, xa:xb + 1]
        upd = inside & (z > sub)
        if upd.any():
            sub[upd] = z[upd]
            img[ya:yb + 1, xa:xb + 1][upd] = col[i]
    return (np.clip(img, 0, 1) * 255).astype(np.uint8)


def rot(ax: float, ay: float) -> np.ndarray:
    ca, sa = np.cos(ax), np.sin(ax)
    cb, sb = np.cos(ay), np.sin(ay)
    rx = np.array([[1, 0, 0], [0, ca, -sa], [0, sa, ca]])
    ry = np.array([[cb, 0, sb], [0, 1, 0], [-sb, 0, cb]])
    return rx @ ry


def preview(aid: str, max_faces: int = 90000):
    path = ASSET_DIR / f"{aid}.glb"
    scene = trimesh.load(path)
    if isinstance(scene, trimesh.Scene):
        meshes = list(scene.geometry.values())
        mesh = trimesh.util.concatenate(meshes) if len(meshes) > 1 else meshes[0]
        nodes = [n for n in scene.graph.nodes_geometry]
    else:
        mesh, nodes = scene, []
    v = np.asarray(mesh.vertices, dtype=np.float64)
    f = np.asarray(mesh.faces, dtype=np.int64)
    color = None
    try:
        vis = mesh.visual
        if hasattr(vis, "vertex_colors") and vis.vertex_colors is not None and len(vis.vertex_colors):
            color = (np.asarray(vis.vertex_colors)[:, :3] / 255.0).astype(np.float32)
    except Exception:
        color = None
    ext = v.max(0) - v.min(0)
    # subsample faces for rasterisation only
    if len(f) > max_faces:
        rng = np.random.default_rng(1)
        sel = rng.choice(len(f), max_faces, replace=False)
        f = f[sel]
    cams = [
        ("front +Z", np.eye(3)),
        ("side +X", rot(0, -np.pi / 2)),
        ("3/4", rot(0.28, -0.62)),
    ]
    tiles = []
    for label, cam in cams:
        im = Image.fromarray(rasterize(v, f, color, cam))
        ImageDraw.Draw(im).text((8, 6), f"{aid}  {label}  ext {ext[0]:.2f} x {ext[1]:.2f} x {ext[2]:.2f}", fill=(20, 20, 20))
        tiles.append(im)
    sheet = Image.new("RGB", (420 * 3, 420), (240, 240, 240))
    for i, t in enumerate(tiles):
        sheet.paste(t, (i * 420, 0))
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    sheet.save(PREVIEW_DIR / f"{aid}.png")

    # geometry diagnostics
    comps = None
    try:
        comps = len(mesh.split(only_watertight=False))
    except Exception:
        pass
    rec = {
        "id": aid, "file": str(path.relative_to(ROOT)).replace("\\", "/"),
        "bytes": path.stat().st_size,
        "meshes": len(scene.geometry) if isinstance(scene, trimesh.Scene) else 1,
        "vertices": int(len(np.asarray(mesh.vertices))),
        "faces": int(len(np.asarray(mesh.faces))),
        "extent_xyz": [round(float(x), 3) for x in ext],
        "bbox_min": [round(float(x), 3) for x in v.min(0)],
        "bbox_max": [round(float(x), 3) for x in v.max(0)],
        "is_watertight": bool(mesh.is_watertight),
        "components": comps,
        "has_vertex_colors": color is not None,
        "preview": f"reports/previews/{aid}.png",
    }
    return rec


if __name__ == "__main__":
    ids = sys.argv[1:]
    out = [preview(a) for a in ids]
    print(json.dumps(out, indent=1))
