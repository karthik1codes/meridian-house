#!/usr/bin/env python
"""Sequential, resumable Modly generation queue for Meridian House.

Policy (enforced here, not left to the caller):
  * exactly ONE Modly CLI job at a time (blocking subprocess, no threads/pool)
  * strict priority order: essential -> important -> decorative (then by id)
  * reference QC gate: clean ref -> pack PNG, flagged_derived -> derived PNG in
    reports/derived_references (recorded as flagged), flagged_multi_object /
    flagged_unusable / missing -> skipped, better reference requested
  * resume: an existing *valid* GLB is never regenerated
  * stop immediately on CUDA OOM or any generation failure (no retries)
  * reports/generation-report.json is rewritten atomically after every asset

Usage:
  python scripts/assets/run_queue.py                 # run whole pending queue
  python scripts/assets/run_queue.py --only a,b      # run selected assets only
  python scripts/assets/run_queue.py --dry-run       # show plan, no generation
  python scripts/assets/run_queue.py --extras        # also process pack extras
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PACK = ROOT / "5floor_office_modly_modly_reference_pack"
MANIFEST = PACK / "manifests" / "assets_manifest.json"
REF_DIR = PACK / "reference_images"
QC_PATH = ROOT / "reports" / "reference_qc.json"
REPORT_PATH = ROOT / "reports" / "generation-report.json"
LOG_DIR = ROOT / "reports" / "logs"
ASSET_DIR = ROOT / "public" / "models" / "assets"
PREVIEW_DIR = ROOT / "reports" / "previews"
CLI_CWD = ROOT / "tools" / "modly"
CLI = CLI_CWD / "tools" / "modly-cli" / "agent.py"
MODEL_ID = "hunyuan3d-mini-fast/generate"
TIMEOUT_S = 1500
POLL_LIMIT = TIMEOUT_S

PRIORITY_ORDER = ["essential", "important", "decorative"]
SKIP_VERDICTS = {"flagged_multi_object", "flagged_unusable", "missing"}
OOM_RE = re.compile(
    r"(out of memory|cuda error|cublas_status_alloc_failed|cudnn_status_alloc_failed|"
    r"memoryerror|allocation on device|outofmemory|killed|sigkill|exited unexpectedly|"
    r"subprocess (died|crashed)|returncode[=: ]+-[0-9])",
    re.IGNORECASE,
)


def now_iso() -> str:
    return datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")


def sha256_of(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def gpu_info() -> dict:
    try:
        out = subprocess.run(
            ["nvidia-smi", "--query-gpu=name,memory.used,memory.total,utilization.gpu", "--format=csv,noheader"],
            capture_output=True, text=True, timeout=10,
        ).stdout.strip()
        return {"raw": out, "at": now_iso()}
    except Exception as exc:  # pragma: no cover
        return {"error": str(exc)}


def validate_glb(path: Path) -> dict:
    """Parse the GLB with trimesh; returns validation dict with `valid` flag."""
    rec: dict = {"path": str(path.relative_to(ROOT)).replace("\\", "/")}
    if not path.exists():
        rec.update(valid=False, error="file missing")
        return rec
    rec["bytes"] = path.stat().st_size
    if rec["bytes"] < 2000:
        rec.update(valid=False, error="file too small")
        return rec
    try:
        import numpy as np
        import trimesh

        scene = trimesh.load(path)
        if isinstance(scene, trimesh.Scene):
            geoms = list(scene.geometry.values())
            mesh = trimesh.util.concatenate(geoms) if len(geoms) > 1 else geoms[0]
            rec["meshes"] = len(geoms)
        else:
            mesh = scene
            rec["meshes"] = 1
        v = np.asarray(mesh.vertices)
        f = np.asarray(mesh.faces)
        ext = v.max(0) - v.min(0)
        try:
            comps = len(mesh.split(only_watertight=False))
        except Exception:
            comps = None
        has_colors = False
        try:
            vis = mesh.visual
            vc = getattr(vis, "vertex_colors", None)
            has_colors = vc is not None and len(vc) > 0
        except Exception:
            pass
        rec.update(
            vertices=int(len(v)),
            faces=int(len(f)),
            extent_xyz=[round(float(x), 4) for x in ext],
            bbox_min=[round(float(x), 4) for x in v.min(0)],
            bbox_max=[round(float(x), 4) for x in v.max(0)],
            is_watertight=bool(mesh.is_watertight),
            components=comps,
            has_vertex_colors=bool(has_colors),
            sha256=sha256_of(path),
        )
        rec["valid"] = bool(len(f) >= 200 and len(v) >= 100 and float(np.isfinite(v).all()) and ext.max() > 0.05)
        if not rec["valid"]:
            rec["error"] = "degenerate mesh (too few faces/vertices or zero extent)"
    except Exception as exc:
        rec.update(valid=False, error=f"parse error: {exc}")
    return rec


def load_manifest() -> list[dict]:
    data = json.loads(MANIFEST.read_text(encoding="utf-8"))
    return data["assets"]


def load_qc() -> dict:
    if not QC_PATH.exists():
        raise SystemExit("reports/reference_qc.json missing - run scripts/assets/prep_references.py first")
    qc = json.loads(QC_PATH.read_text(encoding="utf-8"))
    return {**qc.get("assets", {}), **qc.get("extras", {})}


def reference_for(asset_id: str, qc_entry: dict | None) -> tuple[str | None, str]:
    """Return (absolute reference path, source label) or (None, reason)."""
    if not qc_entry:
        return None, "no_qc_entry"
    verdict = qc_entry.get("verdict")
    if verdict == "clean":
        p = REF_DIR / f"{asset_id}.png"
        return (str(p), "pack_clean") if p.exists() else (None, "pack_ref_missing")
    if verdict == "flagged_derived":
        dp = qc_entry.get("derived_path")
        p = (ROOT / dp) if dp else None
        return (str(p), "derived_flagged") if p and p.exists() else (None, "derived_ref_missing")
    return None, verdict or "unknown"


def build_plan(assets: list[dict], qc: dict, include_extras: bool) -> list[dict]:
    order = {p: i for i, p in enumerate(PRIORITY_ORDER)}
    items = sorted(assets, key=lambda a: (order.get(a.get("priority"), 9), a["id"]))
    plan = []
    for a in items:
        aid = a["id"]
        q = qc.get(aid)
        ref, src = reference_for(aid, q)
        verdict = q.get("verdict") if q else "missing"
        out = ROOT / a.get("output_glb", f"public/models/assets/{aid}.glb")
        plan.append({
            "asset_id": aid, "name": a.get("name"), "priority": a.get("priority"),
            "category": a.get("category"), "floors": a.get("floors", []),
            "pack_reference": a.get("reference_image"),
            "reference_image": ref, "reference_source": src, "verdict": verdict,
            "qc_note": q.get("note") if q else None,
            "output_glb": str(out.relative_to(ROOT)).replace("\\", "/"), "_out": out,
            "eligible": ref is not None and verdict not in SKIP_VERDICTS,
            "skip_reason": None if (ref is not None and verdict not in SKIP_VERDICTS)
            else ("reference flagged: " + (q.get("note") if q else "missing")) ,
        })
    if include_extras:
        known = {a["id"] for a in assets}
        extras = sorted(k for k in qc if k not in known)
        for aid in extras:
            q = qc[aid]
            ref, src = reference_for(aid, q)
            out = ASSET_DIR / f"{aid}.glb"
            plan.append({
                "asset_id": aid, "name": aid.replace("-", " ").title(), "priority": "bonus",
                "category": "bonus", "floors": [], "pack_reference": None,
                "reference_image": ref, "reference_source": src, "verdict": q.get("verdict"),
                "qc_note": q.get("note"),
                "output_glb": str(out.relative_to(ROOT)).replace("\\", "/"), "_out": out,
                "eligible": ref is not None,
                "skip_reason": None if ref is not None else "reference flagged",
            })
    return plan


def report_skeleton(plan: list[dict]) -> dict:
    return {
        "generated_at": now_iso(),
        "project": "Meridian House - 5-floor office",
        "pack_root": str(PACK.relative_to(ROOT)).replace("\\", "/"),
        "source_manifest": str(MANIFEST.relative_to(ROOT)).replace("\\", "/"),
        "pipeline_status": "in_progress",
        "supersedes": "preflight report (pipeline_status=blocked_preflight, 2026-12-16T22:09:34+05:30)",
        "generator": {
            "model_id": MODEL_ID,
            "cli": str(CLI.relative_to(ROOT)).replace("\\", "/"),
            "invocation": "python tools/modly-cli/agent.py --compact generate --image <ref.png> --output <id>.glb --model hunyuan3d-mini-fast/generate --no-texture --progress --timeout 1500",
            "texture_enabled": False,
            "texture_note": "geometry-only: texture pipeline needs uncompiled C++ extensions (custom_rasterizer, differentiable_renderer) + tencent/Hunyuan3D-2 paint weights; materials are applied in-site per category",
            "timeout_s": TIMEOUT_S,
        },
        "policy": {
            "sequential_only": True, "max_concurrent_jobs": 1, "retries": 0,
            "priority_order": PRIORITY_ORDER, "stop_on_oom_or_failure": True,
            "resume_skips_valid_glb": True, "reference_qc_gate": True,
            "derived_refs_flagged": True,
        },
        "reference_qc": {
            "source": "reports/reference_qc.json",
            "pack_clean": [p["asset_id"] for p in plan if p["verdict"] == "clean"],
            "flagged_derived": [p["asset_id"] for p in plan if p["verdict"] == "flagged_derived"],
            "requested_better_references": [
                {"asset_id": p["asset_id"], "name": p["name"], "priority": p["priority"],
                 "floors": p["floors"], "verdict": p["verdict"], "reason": p["qc_note"]}
                for p in plan if not p["eligible"] and p["verdict"] != "bonus"
            ],
            "derived_reference_note": "flagged_derived refs are catalogue tiles (~63-175 px object) with the number badge painted out and a tight square crop upscaled to 1024 px (reports/derived_references/<id>.png). They are a fallback only; better single-object references were requested.",
        },
        "queue": [p["asset_id"] for p in plan if p["eligible"]],
        "assets": {},
        "gpu_errors": [],
        "sessions": [],
    }


def seed_record(p: dict, qc: dict) -> dict:
    return {
        "asset_id": p["asset_id"], "name": p["name"], "priority": p["priority"],
        "category": p["category"], "floors": p["floors"],
        "verdict": p["verdict"], "qc_note": p["qc_note"],
        "reference_source": p["reference_source"],
        "reference_used": (str(Path(p["reference_image"]).relative_to(ROOT)).replace("\\", "/")
                           if p["reference_image"] else None),
        "output_glb": p["output_glb"],
        "status": "pending", "attempts": 0,
        "bytes": None, "vertices": None, "faces": None, "extent_xyz": None,
        "duration_s": None, "log": None, "error": None,
    }


def summarize(report: dict, plan: list[dict]) -> dict:
    recs = report["assets"]
    eligible = [p for p in plan if p["eligible"] and p["priority"] != "bonus"]
    generated = [r for r in recs.values() if r["status"] == "generated"]
    valid = [r for r in generated if r.get("validation", {}).get("valid", True)]
    failed = [r for r in recs.values() if r["status"].startswith("failed")]
    pending = [r for r in recs.values() if r["status"] == "pending"]
    skipped = [p for p in plan if not p["eligible"] and p["priority"] != "bonus"]
    by_priority = {}
    for pr in PRIORITY_ORDER:
        items = [r for r in recs.values() if r.get("priority") == pr and r.get("verdict") != "bonus"]
        by_priority[pr] = {
            "total": len(items),
            "generated": sum(1 for r in items if r["status"] == "generated"),
            "skipped_reference_flagged": sum(1 for r in items if r["status"] == "skipped_reference_flagged"),
            "pending": sum(1 for r in items if r["status"] == "pending"),
            "failed": sum(1 for r in items if r["status"].startswith("failed")),
        }
    return {
        "total_manifest_assets": len([a for a in recs.values() if a.get("verdict") != "bonus"]),
        "generatable": len(eligible),
        "generated": len(generated),
        "valid_glbs": len(valid),
        "failed": len(failed),
        "pending": len(pending),
        "skipped_reference_flagged": len(skipped),
        "clean_reference": len(report["reference_qc"]["pack_clean"]),
        "derived_flagged_reference": len(report["reference_qc"]["flagged_derived"]),
        "total_bytes": sum(r.get("bytes") or 0 for r in generated),
        "total_faces": sum(r.get("faces") or 0 for r in generated),
        "total_vertices": sum(r.get("vertices") or 0 for r in generated),
        "gpu_oom_or_failure_events": len(report["gpu_errors"]),
        "by_priority": by_priority,
    }


def write_report(report: dict, plan: list[dict]) -> None:
    report["generated_at"] = now_iso()
    report["summary"] = summarize(report, plan)
    tmp = REPORT_PATH.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    os.replace(tmp, REPORT_PATH)


def run_cli(aid: str, ref: Path, out: Path, log_path: Path, timeout_s: int) -> dict:
    """Run one Modly CLI generation job, streaming progress into the log."""
    cmd = [
        sys.executable if False else "python", str(CLI), "--compact", "generate",
        "--image", str(ref), "--output", str(out), "--model", MODEL_ID,
        "--no-texture", "--progress", "--timeout", str(timeout_s - 60),
    ]
    env = dict(os.environ)
    env["PYTHONIOENCODING"] = "utf-8"
    env["PYTHONUNBUFFERED"] = "1"
    t0 = time.time()
    log_path.parent.mkdir(parents=True, exist_ok=True)
    progress_lines: list[str] = []
    stdout_lines: list[str] = []
    oom_hit = None
    timed_out = False
    with log_path.open("w", encoding="utf-8", errors="replace") as logf:
        logf.write(f"# cmd: {' '.join(cmd)}\n# started: {now_iso()}\n")
        logf.flush()
        proc = subprocess.Popen(
            cmd, cwd=str(CLI_CWD), stdout=subprocess.PIPE, stderr=subprocess.PIPE,
            text=True, encoding="utf-8", errors="replace", bufsize=1, env=env,
        )
        # Read stderr line-by-line in this thread while draining stdout in a tiny reader thread.
        import threading

        def _drain_stdout():
            for line in proc.stdout:  # type: ignore[union-attr]
                stdout_lines.append(line)

        th = threading.Thread(target=_drain_stdout, daemon=True)
        th.start()
        last_echo = -1
        for line in proc.stderr:  # type: ignore[union-attr]
            logf.write(line)
            logf.flush()
            s = line.strip()
            if OOM_RE.search(s):
                oom_hit = s[:300]
            try:
                obj = json.loads(s)
                if isinstance(obj, dict) and "progress" in obj:
                    progress_lines.append(s)
                    if obj.get("progress") != last_echo:
                        last_echo = obj.get("progress")
                        print(f"[{aid}] {int(time.time() - t0):4d}s progress={obj.get('progress')} {obj.get('step', '')}", flush=True)
            except Exception:
                if s:
                    print(f"[{aid}] log: {s[:160]}", flush=True)
            if time.time() - t0 > timeout_s + 30:
                timed_out = True
                proc.kill()
                break
        rc = proc.wait()
        th.join(timeout=5)
        for line in stdout_lines:
            logf.write("# stdout: " + line)
        logf.write(f"\n# finished: {now_iso()} rc={rc} elapsed={time.time() - t0:.1f}s\n")
    stdout_text = "".join(stdout_lines).strip()
    result = None
    try:
        result = json.loads(stdout_text)
    except Exception:
        pass
    return {
        "rc": rc, "timed_out": timed_out, "elapsed": round(time.time() - t0, 1),
        "result": result, "oom_hit": oom_hit, "stdout_text": stdout_text[:2000],
    }


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", default="", help="comma separated asset ids to run (still respects QC + resume)")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--extras", action="store_true", help="also process non-manifest extras")
    ap.add_argument("--status", action="store_true", help="print status summary and exit")
    args = ap.parse_args()

    assets = load_manifest()
    qc = load_qc()
    plan = build_plan(assets, qc, args.extras)
    plan_by_id = {p["asset_id"]: p for p in plan}
    only = [s.strip() for s in args.only.split(",") if s.strip()]

    # resume existing report records when present
    if REPORT_PATH.exists():
        try:
            old = json.loads(REPORT_PATH.read_text(encoding="utf-8"))
        except Exception:
            old = {}
    else:
        old = {}
    if old.get("generator", {}).get("model_id") == MODEL_ID and isinstance(old.get("assets"), dict):
        report = old
        report.setdefault("reference_qc", {})
        report.setdefault("gpu_errors", [])
        report.setdefault("sessions", [])
        report["queue"] = [p["asset_id"] for p in plan if p["eligible"]]
        report["policy"] = report_skeleton(plan)["policy"]
    else:
        report = report_skeleton(plan)

    # (re)seed reference_qc block + records for every planned asset
    skel = report_skeleton(plan)
    report["reference_qc"] = skel["reference_qc"]
    for p in plan:
        rec = report["assets"].get(p["asset_id"])
        if rec is None:
            report["assets"][p["asset_id"]] = seed_record(p, qc)
            rec = report["assets"][p["asset_id"]]
        # keep dynamic fields for records that already ran; refresh static metadata
        for k in ("name", "priority", "category", "floors", "verdict", "qc_note",
                  "reference_source", "reference_used", "output_glb"):
            rec[k] = seed_record(p, qc)[k]
        if not p["eligible"] and rec["status"] in ("pending",):
            rec["status"] = "skipped_reference_flagged"
            rec["error"] = p["skip_reason"]
        # for extras drop old skip label
        if p["eligible"] and rec["status"] == "skipped_reference_flagged":
            rec["status"] = "pending"
            rec["error"] = None

    if args.status or args.dry_run:
        for p in plan:
            rec = report["assets"][p["asset_id"]]
            mark = "RUN " if p["eligible"] else "SKIP"
            print(f"{mark} {p['priority']:10} {p['asset_id']:24} {rec['status']:26} {p['verdict']:22} {rec.get('bytes') or ''} {p['reference_source']}")
        if args.status:
            return 0

    # choose runnable assets
    runnable = []
    for p in plan:
        if only and p["asset_id"] not in only:
            continue
        if not p["eligible"]:
            continue
        if p["asset_id"] not in report["assets"]:
            report["assets"][p["asset_id"]] = seed_record(p, qc)
        rec = report["assets"][p["asset_id"]]
        if rec["status"].startswith("failed"):
            continue  # no retries; prior failure
        out: Path = p["_out"]
        if out.exists():
            val = validate_glb(out)
            if val.get("valid"):
                rec["status"] = "generated"
                rec["validation"] = val
                rec.update(bytes=val["bytes"], vertices=val["vertices"], faces=val["faces"],
                           extent_xyz=val["extent_xyz"], sha256=val.get("sha256"), error=None)
                rec.setdefault("note", "resumed: existing valid GLB kept, not regenerated")
                continue
            # invalid existing file -> keep aside, regenerate
            bad = out.with_suffix(out.suffix + ".invalid")
            out.replace(bad)
            print(f"[{p['asset_id']}] existing GLB invalid ({val.get('error')}); moved to {bad.name}", flush=True)
        runnable.append(p)
        rec["status"] = "pending"

    write_report(report, plan)
    if args.dry_run:
        print(f"\n{len(runnable)} asset(s) would be generated.")
        return 0
    if args.status:
        print(json.dumps(report.get("summary", {}), indent=1))
        return 0

    print(f"Queue: {len(runnable)} asset(s) to generate, sequential, one job at a time.")
    session = {"started_at": now_iso(), "gpu_start": gpu_info(), "jobs": [], "finished_at": None}
    report["sessions"].append(session)
    stop_reason = None

    for idx, p in enumerate(runnable):
        aid = p["asset_id"]
        rec = report["assets"][aid]
        out: Path = p["_out"]
        ref = Path(p["reference_image"])
        if stop_reason:
            break
        if not ref.exists():
            rec["status"] = "failed"
            rec["error"] = f"reference missing at run time: {ref}"
            stop_reason = f"{aid}: reference missing"
            report["gpu_errors"].append({"asset_id": aid, "at": now_iso(), "type": "reference_missing", "detail": stop_reason})
            write_report(report, plan)
            break
        out.parent.mkdir(parents=True, exist_ok=True)
        log_path = LOG_DIR / f"{aid}.log"
        rec["attempts"] = (rec.get("attempts") or 0) + 1
        rec["status"] = "running"
        rec["started_at"] = now_iso()
        rec["log"] = str(log_path.relative_to(ROOT)).replace("\\", "/")
        write_report(report, plan)
        print(f"\n=== [{idx + 1}/{len(runnable)}] generating {aid} ({p['priority']}, ref={p['reference_source']}) ===", flush=True)
        res = run_cli(aid, ref, out, log_path, TIMEOUT_S)
        elapsed = res["elapsed"]
        result = res["result"] or {}
        ok = bool(result.get("ok")) and res["rc"] == 0 and out.exists()
        detail_text = (res.get("oom_hit") or "") + " " + json.dumps(result)[:1500]
        is_oom = bool(OOM_RE.search(detail_text)) and not ok
        val = validate_glb(out) if out.exists() else {"valid": False, "error": "no output file"}
        rec["finished_at"] = now_iso()
        rec["duration_s"] = elapsed
        rec["bytes"] = val.get("bytes")
        rec["vertices"] = val.get("vertices")
        rec["faces"] = val.get("faces")
        rec["extent_xyz"] = val.get("extent_xyz")
        rec["sha256"] = val.get("sha256")
        rec["validation"] = val
        job = {"asset_id": aid, "ok": ok and val.get("valid", False), "elapsed_s": elapsed,
               "rc": res["rc"], "timed_out": res["timed_out"], "bytes": val.get("bytes")}
        session["jobs"].append(job)
        if ok and val.get("valid"):
            rec["status"] = "generated"
            rec["error"] = None
            if result.get("run", {}).get("id"):
                rec["run_id"] = result["run"]["id"]
            print(f"[{aid}] OK in {elapsed:.0f}s  {val.get('bytes')} bytes  {val.get('faces')} faces  ext={val.get('extent_xyz')}", flush=True)
        else:
            fail_type = "oom" if is_oom else ("timeout" if res["timed_out"] else "generation_failed")
            rec["status"] = "failed_oom" if is_oom else "failed"
            rec["error"] = (result.get("error") or result.get("message") or res.get("oom_hit")
                            or ("timeout" if res["timed_out"] else f"rc={res['rc']}") + f" {detail_text[:300]}")
            ev = {"asset_id": aid, "at": now_iso(), "type": fail_type, "detail": rec["error"][:500],
                  "log": rec["log"], "rc": res["rc"], "elapsed_s": elapsed,
                  "gpu": gpu_info()}
            report["gpu_errors"].append(ev)
            stop_reason = f"{aid}: {fail_type}: {rec['error'][:200]}"
            report["pipeline_status"] = "stopped_on_failure"
            print(f"[{aid}] FAILED ({fail_type}): {rec['error'][:400]}", flush=True)
            print("STOPPING QUEUE (policy: stop on OOM/failure, no retries).", flush=True)
        write_report(report, plan)

    session["finished_at"] = now_iso()
    session["gpu_end"] = gpu_info()
    if stop_reason:
        report["pipeline_status"] = "stopped_on_failure"
        report["stop_reason"] = stop_reason
    else:
        s = report.get("summary", {})
        report["pipeline_status"] = "complete" if s.get("pending", 1) == 0 and s.get("failed", 1) == 0 else "in_progress"
        report.pop("stop_reason", None)
    write_report(report, plan)
    print("\nSummary:", json.dumps({k: v for k, v in report["summary"].items() if k != "by_priority"}, indent=1))
    return 2 if stop_reason else 0


if __name__ == "__main__":
    raise SystemExit(main())
