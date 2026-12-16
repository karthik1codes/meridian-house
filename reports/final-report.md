# Meridian House - Modly asset integration

**Branch:** `feature/modly-asset-integration` (from `main` @ `151c43b`)
**Status:** complete - 30/30 generatable assets generated, validated, optimized, integrated and placed; 0 GPU failures; 0 placement-audit issues.

This document is the human-readable companion of the two machine-readable reports:

| Report | Contents |
| --- | --- |
| `reports/generation-report.json` | per-asset generation, validation and optimization records, GPU error list, queue policy |
| `reports/placement-report.json` | every GLB instance placed per floor/room, catalog status, automated bounds/overlap audit |
| `reports/reference_qc.json` | verdict for all 40 manifest references (and 2 extras) |

---

## 1. Reference pack audit

The pack (`5floor_office_modly_modly_reference_pack`, already extracted at the project root) was inspected image by image before anything was sent to Modly:

| Verdict | Count | Meaning / action |
| --- | --- | --- |
| `clean` | 1 | `office-chair` - native quality, used as-is |
| `flagged_derived` | 29 (+2 extras) | usable but low quality (upscaled/composited catalogue tiles). Cropped/isolated copies were written to `reports/derived_references/` and used only after this was recorded. |
| `flagged_multi_object` | 8 | `conference-table`, `desktop-pc`, `dining-table`, `glass-partition`, `office-desk`, `reception-desk`, `workstation-2p`, `window-panel` - several objects in one tile; **skipped**, better references requested |
| `flagged_unusable` | 1 | `landscape-tree` - insufficient detail; **skipped** |
| `missing` | 1 | `water-bottle-station` - no reference image in the pack; **skipped** |

Two extra references (`printer`, `projector`) exist in the pack but are not part of the 40-asset manifest; they were QC'd, not generated.

No poor-quality reference was ever sent to Modly silently - the QC verdict is stored per asset in `generation-report.json`.

## 2. Modly + GPU preflight

- Modly v0.5.2 (official repo: https://github.com/lightningpixel/modly), API on `127.0.0.1:8765`, data on `D:`.
- Generation model: `hunyuan3d-mini-fast/generate` (Hunyuan3D 2 Mini Fast) - the 8 GB-VRAM friendly configuration; weights and the rembg cache were pre-fetched.
- Geometry-only output (`--no-texture`): texturing is unavailable in this installation (uncompiled C++ extensions, missing paint weights), so all assets are untextured GLB geometry shaded by in-site PBR material presets.
- CLI used (documented form): `modly --compact generate --image <png> --output <glb> --model hunyuan3d-mini-fast/generate --no-texture --progress --timeout 1500`.
- GPU: RTX 4050 Laptop, 8 GB. Warm jobs take ~100-140 s per asset.

## 3. Generation queue

- Strictly sequential: exactly one active Modly job, driven by `scripts/assets/run_queue.py` (no parallel workers, no `Promise.all`).
- Priority order essential (14) -> important (18) -> decorative (8); persistent and resumable; valid GLBs are never regenerated.
- Policy `stop_on_oom_or_failure`: a GPU OOM/failure stops the queue and keeps the logs - **it never triggered**.
- Result: **30/30 generated, 30 valid GLBs, 0 failures, 0 GPU OOM/failure events** (455.6 MB raw, 501,900 faces after optimization).

## 4. Web optimization

`scripts/assets/optimize_glbs.py` (pymeshlab quadric edge collapse, normals preserved, per-asset face budgets):

| | Bytes | Faces |
| --- | --- | --- |
| Raw Modly output (archived in `reports/glb_source/`, git-ignored) | 455.6 MB | ~23 M |
| Shipped GLBs (`public/models/assets/*.glb`) | **3.81 MB** | **210,400** |

`scripts/assets/sync_catalog.py` flips `shipped` flags in `src/config/assetCatalog.js` only when the optimized file exists, is smaller than the raw archive and passed validation - `hasAsset(id)` can never point at a missing file.

## 5. Integration architecture

- `src/config/assetCatalog.js` - 30 catalog entries: fit axis, real-world size, anchor, default PBR preset, label, category.
- `src/lib/assets.js` - cached GLB loader + geometry normalizer (yaw, uniform fit, XY-centre, bottom/top/centre anchor, attribute stripping).
- `src/lib/assetMaterials.js` - per-preset PBR materials (fabric sheen, leather, wood/metal grain via `onBeforeCompile`, roughness modulation) with floor-fade compatible uniforms.
- `src/components/Building/AssetInstances.jsx` - lazy, per-floor instancing: one `InstancedMesh` per asset+preset, registered with the floor fade registry, disposed on rebuild/unmount, raycast disabled so room picking still works.
- `src/lib/furniture.js` - procedural kit now falls back only when a GLB is not shipped; every replacement keeps its exact original footprint. `buildFurniture()` returns `{ prims, placements }`.
- `src/lib/geometry.js` - door placements, lintels over solid doorways, lift-core south doorway sized for the elevator-door GLB.
- `src/lib/roomAssets.js` + `RoomInformation.jsx` - room info panels list the modelled assets per room (hover and inspection modes).

## 6. Placement

396 GLB instances of all 30 assets (plus the retained procedural kit):

| Floor | Name | GLB instances | Distinct GLB assets | Procedural primitives |
| --- | --- | --- | --- | --- |
| 0 | Ground Floor | 53 | 18 | 146 |
| 1 | First Floor | 86 | 24 | 135 |
| 2 | Second Floor | 70 | 13 | 237 |
| 3 | Third Floor | 81 | 19 | 152 |
| 4 | Fourth Floor | 106 | 21 | 125 |

Coordinate system: metres, per-floor local frame, `y = 0` at slab underside (`FLOOR_Y = 0.308`), ceiling plane 3.22 m, yaw around +Y with the model front at +Z.

Automated audit (`placement_report.mjs`, using real GLB extents):

- out-of-room placements: **0**
- overlapping furniture pairs: **0**

Scale sanity (`check_dimensions.py`): every catalog size is inside the architectural ranges from the brief (chairs 0.7-1.25 m class, sofas 1.6-2.4 m wide, fridge 1.5-2.2 m tall, ...).

## 7. Realism

- HDRI image-based lighting (`public/hdri/studio_small_08_1k.hdr`, Poly Haven CC0), ACES filmic tone mapping, exposure 0.8.
- PBR presets instead of plastic/glowing primitives; plants, fabrics and metals use physically plausible roughness/metalness.
- No saturated bloom or glowing edges; the existing warm/cool light palette is preserved.
- Glass/wood/concrete floor finishes stay the existing procedural textures (free, generated in code).

## 8. Interaction and scroll experience

All five floor styles are preserved (cutaway, isometric, blueprint, exploded, dollhouse). Verified in-browser:

- floor navigation, floor isolation, return to the full building;
- room hover -> info panel with asset chips, click -> inspect mode, "Exit room inspection";
- camera orbit/zoom;
- no runtime, shader or asset-loading errors in the console.

## 8. Performance pass (measured)

Bottleneck analysis on the Intel UHD iGPU (RTX 4050 not selected by default) showed the scene is
**fill-rate / transparent-overdraw bound**, not triangle bound:

| Experiment (floor isolated) | FPS |
| --- | --- |
| baseline | 4.9 |
| all instanced furniture+assets hidden | 5.5 |
| render resolution halved | 9.9 |
| very transparent meshes (ghost floors, opacity < 0.2) hidden | 18.4 |

Optimizations applied:

1. **Asset decimation tightened** (quality checked on before/after previews): 9.06 MB / 501,900 faces -> 3.81 MB / 210,400 faces.
2. **Ghost-floor culling**: when a floor is focused (fade < 0.2), the other floors' GLB interiors are hidden; the 0.14 architecture fade is preserved.
3. **Distance LOD**: small equipment stops rendering beyond 40 m from a floor.
4. **Shadow trimming**: only furniture and architecture cast shadows.
5. **Material split**: presets without sheen/clearcoat compile the cheaper `MeshStandardMaterial` (182 standard vs 82 physical in the scene).

Result (same measurement method):

| Metric | Before | After |
| --- | --- | --- |
| Scene triangles (fully exploded) | 11.38 M | 2.45 M |
| Draw calls (floor isolated) | 476 | 299 |
| Rendered triangles per frame (floor isolated) | 4.71 M | 0.52 M |
| GLB payload | 9.06 MB | 3.81 MB |
| FPS - Intel UHD, overview | 5.8 | 8.2 |
| FPS - Intel UHD, floor focused | 4.6 | 6.1 |
| FPS - RTX 4050, exploded / isolated / overview | not measured | 60.0 / 60.1 / 59.4 (vsync cap) |

The RTX 4050 reaches the 60 FPS target; the Intel UHD does not reach 30 FPS - the remaining cost is
dominated by the ghost floors' transparent overdraw (hiding them entirely triples the frame rate,
but that would remove the intentional context silhouette) and by the iGPU's fill rate. The
in-app browser window can only be moved to the RTX 4050 via Windows graphics settings.

## 9. Testing

- `npm run lint` - no errors.
- `npm run build` - succeeds (pre-existing large-chunk warning for the three.js bundle).
- Browser checks at 1440x900 for all floor sections and the full-building overview; room interaction verified programmatically against the live DOM.

## 10. Known limitations

- Textures: not generated (Modly texturing unavailable in this install); assets rely on in-site PBR presets. Vertex colours were stripped at load.
- 10 manifest assets are intentionally still procedural (see section 1): they keep their original fallback furniture.
- Raw GLB archives in `reports/glb_source/` are git-ignored (large); `sync_catalog.py` expects them next to the shipped files.

## 11. Better references requested

Please provide one clean, single-object, high-resolution render (white/neutral background, full object in frame) for:

| Asset | Problem with the current reference |
| --- | --- |
| `conference-table` | table + 8 chairs + plants in one tile |
| `desktop-pc` | multiple objects (tower, monitor, peripherals) |
| `dining-table` | table + chairs composed together |
| `glass-partition` | several partition variants in one tile |
| `office-desk` | desk + chair + monitor composed together |
| `reception-desk` | desk + chair + decor composed together |
| `workstation-2p` | two workstations + chairs in one tile |
| `window-panel` | several window variants in one tile |
| `landscape-tree` | unusable - insufficient detail |
| `water-bottle-station` | missing from the pack |

Once dropped into `reference_images/` (same file names), the queue can be resumed with `python scripts/assets/run_queue.py` - it skips everything already generated.
