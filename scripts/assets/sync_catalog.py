"""Sync `shipped: true|false` flags in src/config/assetCatalog.js with the GLBs
that are actually web-optimized and validated on disk.

An asset counts as shipped when public/models/assets/<id>.glb exists, has a raw
archive reports/glb_source/<id>.raw.glb, and the public copy is decimated
(smaller than raw).  This keeps `hasAsset(id)` honest: only validated,
web-optimized models replace their procedural fallbacks.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CATALOG = ROOT / "src" / "config" / "assetCatalog.js"
PUB = ROOT / "public" / "models" / "assets"
RAW = ROOT / "reports" / "glb_source"


def shipped_ids():
    out = set()
    for p in sorted(PUB.glob("*.glb")):
        raw = RAW / f"{p.stem}.raw.glb"
        if raw.exists() and p.stat().st_size < raw.stat().st_size:
            out.add(p.stem)
    return out


def main() -> int:
    ids = shipped_ids()
    text = CATALOG.read_text(encoding="utf-8")
    changed = []

    def repl(m):
        aid, body = m.group(1), m.group(2)
        want = "true" if aid in ids else "false"
        new_body, n = re.subn(r"shipped: (?:true|false)", f"shipped: {want}", body, count=1)
        if n and new_body != body:
            changed.append((aid, want))
        return f"  '{aid}': {{{new_body}}}"

    text2 = re.sub(r"^  '([a-z0-9-]+)': \{((?:[^\n]*\n)*?)  \}", repl, text, flags=re.M)
    CATALOG.write_text(text2, encoding="utf-8")
    print(f"shipped {len(ids)}: {', '.join(sorted(ids))}")
    if changed:
        print("updated flags:", ", ".join(f"{a}={v}" for a, v in changed))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
