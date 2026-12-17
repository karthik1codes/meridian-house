# Meridian House — Premium 3D Office Visualization & Interactive Floor Explorer

**Branch:** `feature/modly-asset-integration`
**App root:** `D:\3dtest` (Vite + React 19 + React Three Fiber 9 + three 0.187 + zustand + GSAP ScrollTrigger)
**Status:** complete — visual redesign, three viewing modes, true floor isolation, plan cut, optional fourth-storey layer assembly, responsive/mobile fixes and final desktop + mobile QA all validated on the final tree.

This report supersedes the earlier Modly integration report. The asset pipeline itself was **not** rebuilt or re-run; its machine-readable history remains in `reports/generation-report.json`, `reports/placement-report.json` and `reports/reference_qc.json`.

---

## 1. What was preserved

- Five floors, 30 × 20 m footprint, 3.6 m storey height, every room layout and room programme.
- All **40 GLB assets** in `public/models/assets/` (5.26 MB, 290,362 faces), their catalog entries (`src/config/assetCatalog.js`), material presets and per-room placements: **375 GLB instances of all 40 distinct assets**, 0 out-of-room placements, 0 overlaps (per `reports/placement-report.json`).
- Asset caching / lazy per-floor instancing, procedural fallback furniture, room asset chips.
- Room hover → info card, click → inspection mode with camera flight, orbit around the room, "Exit room inspection".
- Floor navigation rail, scroll-driven narrative (GSAP ScrollTrigger), scroll progress, orbit and zoom.
- The floor-2 **Blueprint → Built** scroll morph (blueprint lines, dimensions and labels resolve into the 3D floorplate).
- One GPU job at a time policy — no new generation jobs were launched for this pass; no paid assets or APIs were used.

---

## 2. Visual redesign

The scene was retuned from a flat grey model into a warm, contemporary Bengaluru commercial-office visualization. All parameters are procedural / code-driven (no paid texture packs).

| Element | Final treatment |
| --- | --- |
| Exterior glazing | `#a9b9bc`, opacity 0.24 (no oversized glass transparency) |
| Interior glass / partitions | `#b3c3c6`, opacity 0.15 |
| Graphite framing & mullions | `#33373b`, metalness 0.62, roughness 0.46 |
| Entrance canopy | `#4a4f53` |
| Walls | `#eae5db` warm architectural white |
| Structural floor slabs | `#c7c2b8` light grey concrete |
| Room floor base | `#e9e5de` warm stone |
| Blueprint palette | ink `#34506a`, cyan `#8fb6cc`, line work `#a3c6d6` (replaces saturated blueprint blue) |
| Pool water | `#4e646b` |
| Terrain | `#f2f3ec`, site tile 72 m |

**Lighting / atmosphere**

- ACES filmic tone mapping, exposure 0.9; sun directional light intensity 2.15 `#ffeed8` from (−34, 31, 28), hemisphere 0.36, cool fill light, HDRI environment intensity 0.56, background intensity 0.8.
- Atmospheric fog `#d8e1e7`, near 95 m / far 345 m, matched to the sky so the horizon dissolves softly instead of ending in a hard plane.
- One Poly Haven CC0 HDRI sky added to `public/hdri/` (`kloofendal_48d_partly_cloudy_puresky_1k.hdr`, alongside the pre-existing `studio_small_08_1k.hdr`) and used as both the visible sky dome and the IBL source (`backgroundIntensity` 0.8, `environmentIntensity` 0.56) after `resolution={256}` prefiltering — warm sun bounce with cool blue-grey sky reflections.
- Warm interior glow: each floor carries a `pointLight` that only rises (intensity → 16) for the isolated storey, giving the open plates a soft golden interior wash.

**Landscape & skyline (replacing the flat grey plane)**

- Every tree is built from 10 overlapping spheres with procedural `foliage` / `hedge` textures (noise-modulated greens) instead of single blobs; hedges line the site edge.
- The wider Bengaluru-style context is 56 distant building blocks at radius 250–360 m plus 150 treeline blobs at radius 86–142 m, fading into fog.
- Pool with water colour, warm stone paving, terracotta planting beds and muted accents.
- Seeded, deterministic placement (no layout flicker between reloads).

---

## 3. Viewing modes (toolbar)

A fixed toolbar (`src/components/Interactions/ViewModes.jsx`) exposes the three modes and works alongside the scroll story:

| Mode | Label | Behaviour |
| --- | --- | --- |
| **A** | Full Building | All five storeys, façade, roofscape and landscape; scroll to top or press the mode to return to the establishing view (or scroll to the closing "One Coherent Whole" section). |
| **B** | Isolated Floor | Only the chosen storey, at its true architectural elevation, with the context toolbar (floor chips `00`–`04`, **Plan cut**, **Orbit**). |
| **C** | Exploded View | The five storeys lifted 6.8 m apart along one vertical axis (y = 0 / 6.8 / 13.6 / 20.4 / 27.2 m), roof hidden, five clickable level labels `00 GROUND` → `04 FOURTH`; clicking a label isolates that level in Mode B. |

### 3.1 Mode B — true visibility isolation

Isolation is **hard visibility, not ghosting**: every non-isolated storey's whole subtree (`floor-<id>` group, including slab, walls, façade, core, furniture, GLB instances, ceiling and lights) is switched to `visible = false` by `BuildingFloor`. Because the subtree is invisible in three.js:

- it is not drawn and casts no shadows (no residual ground shadows from upper floors);
- the roof group is hidden;
- the overhead layers (`lights`, `utilities`) of the isolated floor are hidden and its ceiling plate's material is switched off (`opacity 0`, `visible false`);
- the isolated storey eases down to its true elevation `floor.id × 3.6 m` — 0, 3.6, 7.2, 10.8, 14.4 m — even if the visitor arrived from the exploded view;
- the warm interior `pointLight` fades in only for the isolated storey.

All five floors were checked individually in the live scene graph (`vis` arrays in the QA log below).

### 3.2 Mode C — exploded assembly

- Spread is `floor.id × 6.8 m`; scroll keyframes keep the lift confined to the exploded section and midpoint.
- Clicking any level label ("00 GROUND FLOOR" … "04 FOURTH FLOOR") isolates that floor in Mode B; the layer-stack button disappears outside the exploded view and the layer assembly closes itself.

---

## 4. Plan cut (Three.js clipping plane)

`renderer.localClippingEnabled = true`; in Mode B the **Plan cut** button in the context toolbar switches on one world-space horizontal clipping plane per isolated floor:

- plane normal (0, −1, 0), world constant = `floor.id × 3.6 + 0.308 + 1.35` → cuts every wall, glazing pane, column, door and tall furniture piece ≈ 1.35 m above that storey's finished floor, leaving a classic architectural plan cut.
- Applied only to the isolated floor's materials (raycast pick meshes and `noClip` items excluded; GLB instance materials receive the same plane through `AssetInstances`); every other floor stays unclipped (0 clipped materials).
- Toggling off clears `clippingPlanes` on every material and removes the clip state (`needsUpdate` flagged).

Validated values: desktop First Floor `clipMatsFloor1 = 64` at plane constant 5.25, others `[0,0,0,0]`; mobile Ground Floor `clipMats = 66` at constant 1.65; off → `0`.

---

## 5. Optional fourth-storey layer assembly ("Level 04")

The third-floor storey index (`FLOORS[3]`, "The Social Floor") can be decomposed into six construction layers, but **only on explicit request and only in the Exploded view**:

- **Off by default.** The `Stack 04 layers` button exists only in Mode C. In Mode B the button is not rendered; leaving the exploded section auto-closes the stack and resets layer isolation. QA asserts that by default the fourth storey has `slabY = 0, wallsY = 0, furnitureY = 0` and its ceiling plate is hidden.
- **Fan-out** (`src/components/Floors/ThirdFloor.jsx`): `amount = smoothstep(0.14, 0.5, scrollState.local)` so the layers are fully open at the exploded midpoint; offsets from `FOURTH_FLOOR_LAYERS` (`src/config/buildingConfig.js`):

  | Layer | Offset above slab | Note |
  | --- | --- | --- |
  | Structural slab | 0.00 m | Concrete · 300 mm |
  | Walls & partitions | 1.55 m | Gypsum · glass |
  | Furniture | 3.10 m | Oak · fabric |
  | Ceiling | 4.35 m | Acoustic raft — ceiling plate becomes opaque when stacked |
  | Lighting fixtures | 5.05 m | Linear LED |
  | Electrical & services | 5.75 m | Duct · conduit |

- **Layer panel** (DOM, not 3D callouts): a fixed `.layer-panel` rendered beside the toolbar — "Level 04 · stacked assembly / Construction layers" with six pressed-state rows and a **Show all layers** reset (disabled when nothing is isolated). Clicking a row isolates that layer plus the slab (e.g. Walls isolation leaves only `walls` + `slab` visible); the reset restores all six. The panel closes with the stack.
- **Placement:** desktop left 40 px / top 112 px, width 224 px (clear of level labels and the caption); ≤900 px left 22 / top 96 / width 204; ≤560 px right 8 / top 142 / width 180 (clear of the toolbar at y ≤ 129, the level labels on the left and the bottom-sheet caption at y ≥ 694). This replaced earlier `Html` 3D callouts that overlapped the caption on desktop and each other on mobile.

---

## 6. Interaction & responsive fixes

- **Orbit drag no longer selects rooms/floors.** R3F fires `onClick` after a drag with a pixel-distance `delta`; `RoomFloor` and `BuildingFloor` pick handlers now `e.stopPropagation()` first and ignore events with `e.delta > 4`. Click/tap (≤ 4 px) still selects. Verified on desktop and mobile: the orbit drag moves the camera with `selectedRooms = 0`, and a real click/tap on the room afterwards still opens inspection.
- **Orbit distance for isolated floors.** `OrbitControls maxDistance` raised from 85 to 130 m for non-room orbit (26 m while inspecting a room) so the portrait isolated-floor framing (~116 m camera distance) is never snapped in when orbiting on mobile.
- **Mobile caption = bottom sheet.** At ≤ 560 px the caption is fixed (`left/right 12 px`, `bottom 14 px`), body copy line-clamped, instead of a translucent panel across the middle of the scene.
- **Mobile intro hero.** The intro section is 110 vh tall, so the hero is docked at `bottom: calc(10vh + 16px)` and now carries a slightly larger, stronger radial paper scrim behind the eyebrow and heading — the copy reads cleanly over the road in the 390 × 844 portrait framing.
- **No horizontal overflow.** `#scroll-root { overflow-x: clip }`; visual width = layout width = 390 px on mobile (no `html`-level overflow hack).
- **Compact Orbit button.** Below 900 px the floor-info card (and its "Orbit this floor" button) is hidden, so the context toolbar shows a compact **Orbit / Done orbiting** toggle next to floor chips and **Plan cut** (rows at 54–336 px inside 390 px).
- **On-brand favicon.** `public/favicon.svg` replaced with a paper/ink M monogram + terracotta rule, linked from `index.html` as `<link rel="icon" type="image/svg+xml">` (removes stray `/favicon.ico` requests and the leftover template bolt icon).
- **Copy.** Floor 3 is now "The Social Floor" with note "Drag to orbit · Stack 04 layers in Exploded view" and style label "Open plate · stackable layers"; copy mentions the optional layer stacking consistently in `buildingConfig.js` and `experienceConfig.js`.

---

## 7. Files added / changed

- **New:** `src/components/Interactions/ViewModes.jsx`, `scripts/dev/qa.mjs` (CDP screenshot / eval helper), `scripts/dev/qa-functional.mjs` (desktop + mobile functional suite), `public/hdri/kloofendal_48d_partly_cloudy_puresky_1k.hdr`.
- **Modified (26 source/config files):** `src/App.jsx`, `src/index.css`, `src/store/useExperience.js`, `src/config/buildingConfig.js`, `src/config/experienceConfig.js`, `src/hooks/useScrollTimeline.js`, `src/lib/{scrollTo,textures,geometry,furniture,assetMaterials}.js`, `src/components/Scene/{Experience,Site}.jsx`, `src/components/Building/{Building,BuildingFloor,FloorSlab,Walls,Facade,Core,RoomFloor,Furniture,AssetInstances}.jsx`, `src/components/Floors/{SecondFloor,ThirdFloor}.jsx`, `src/components/Interactions/CameraRig.jsx`, `src/components/UI/Sections.jsx`, plus `index.html` and `public/favicon.svg`.
- **Unchanged:** `public/models/assets/*.glb` (all 40), asset catalog, `reports/generation-report.json`, `reports/placement-report.json`, `reports/reference_qc.json`, `reports/glb_source/` archives.

---

## 8. Validated QA results (final tree)

**Harness** — `scripts/dev/qa-functional.mjs` drives the running Vite dev server (`http://127.0.0.1:5173/`) through raw Chrome DevTools Protocol in headless Chrome 158 (`--headless=new --force_high_performance_gpu`, CDP 127.0.0.1:9334). It uses trusted mouse / wheel / touch events, reads the live three.js scene graph and `renderer.info.render`, and captures screenshots. Exit code is 0 only if every check passes with zero console errors. Both suites were run on the committed script after the last source edit.

### 8.1 Desktop 1440 × 900 — **44 / 44 checks PASS**, console errors **0**, failed network requests **0**

- Renderer: `ANGLE (NVIDIA, NVIDIA GeForce RTX 4050 Laptop GPU (0x000028E1) Direct3D11 vs_5_0 ps_5_0, D3D11)`, `dpr 1`, innerWidth 1440 / scrollWidth 1425 (15 px classic scrollbar, no horizontal overflow).
- **Mode A:** intro section active, mode reads "A FULL BUILDING", all 5 floors + roof visible (opacity 1); "Full Building" toolbar button returns to the intro with the roof restored; the closing section rebuilds all floors at true elevation 0 / 3.6 / 7.2 / 10.8 / 14.4 m with roof visible.
- **Mode C:** toolbar switches to "C EXPLODED VIEW"; 5 clickable level labels; floors lifted 0 / 6.8 / 13.6 / 20.4 / 27.2 m, all visible, roof hidden; caption "The Whole, Decomposed" visible; clicking "01 FIRST FLOOR" isolates floor 1 (visibility `[false,true,false,false,false]`, y = 3.6, roof hidden), chip `01` active, Stack button gone.
- **Mode B, each floor:** only that floor visible at its true elevation (0, 3.6, 7.2, 10.8, 14.4 m), roof hidden, active chip and floor-info heading correct; overhead `lights` and `utilities` hidden and ceiling plate off (floor 4 has no ceiling plate mesh; probe reports `null`).
- **Layer stack:** button "Stack 04 layers" present and layers NOT fanned by default; ON → "Close 04 layers", panel lists 6 rows (slab, walls, furniture, ceiling, lighting, electrical), walls 1.55 / furniture 3.1 / lights 5.05 / utilities 5.75 m, ceiling plate opaque; "Walls" row isolates walls + slab only (`furniture/lights/utilities = false`, 1 active row); "Show all layers" restores everything; OFF → all offsets 0, panel removed, ceiling hidden again.
- **Plan cut:** ON on floor 1 → clipping planes on 64 material slots of floor 1 only (plane constant 5.25), 0 on the other floors; OFF → 0 clipped materials.
- **Orbit / zoom:** drag rotates isolated floor at constant distance (camera moved 18.9 m, distance 37.99 → 37.99) and, crucially, does **not** select any room (`selectedRooms = 0`); wheel zoom-in dollies 37.99 → 36.65; "Orbit this floor" exit reframes exactly to the start pose; "Exit room inspection" closes the room panel.
- **Rooms:** real hover over Reception & Lobby floor shows the inspection card ("FLOOR 00 · 67.0 m² · Reception & Lobby", asset chips include Monitor, Lounge chair, Reception desk…); click selects it (`room-info--selected`, "EXIT ROOM INSPECTION"), camera flies in, orbit drag moves the camera around the room (camera 0, 8.62, 18.13 → 4.95, 9.49, 16.36).
- **Finale:** caption "One Coherent Whole" visible with 5 floor buttons; "03 THIRD" isolates the third floor (y = 10.8, roof hidden).

### 8.2 Mobile 390 × 844 — **25 / 25 checks PASS**, console errors **0**, failed network requests **0**

- Same RTX 4050 ANGLE renderer; innerWidth 390 = scrollWidth 390 = visualViewport 390, `dpr 1`.
- Mode toolbar fits inside 390 px (three buttons, x 54–336).
- Intro hero fully inside the viewport (scrim + `bottom: calc(10vh + 16px)`).
- Tap "Exploded View" → exploded stack with 5 labels, roof hidden; "Stack 04 layers" button visible in exploded mode; ON → viewport-height check, layer panel 6 rows all inside x 212–372 and stacked 33 px apart with no overlap, layers fanned to 1.55 / 3.1 / 5.05 / 5.75, ceiling opaque; "Show all layers" inside viewport; OFF collapses layers and removes the panel.
- Tapping level label "00 GROUND FLOOR" isolates floor 0 (`[true,false,false,false,false]`, y = 0, roof hidden).
- Caption becomes a fixed bottom sheet: 12–378 px horizontally, top 694 / bottom 830, heading "Arrival & Operations", visible.
- Context toolbar (chips `00`–`04`, **Plan cut**, **Orbit**) all visible inside 390 px (38–352 px); floor-nav chips inside viewport.
- **Plan cut** ON → 66 clipped materials at constant 1.65; OFF → removed.
- Compact **Orbit** button present (282–352 px); trusted single-finger drag orbits isolated floor (camera [70.27, 70.77, 60.73] → [39.38, 77.4, 78.23]) without selecting a room (`selectedRooms = 0`); two-finger pinch changes distance 115.73 → 62.18.
- Floor chip `03` isolates third floor (y = 10.8, others + roof hidden).
- Tap a room → selected, inspection panel rect [16, 613, 374, 824] inside the viewport, "EXIT ROOM INSPECTION" closes it.

### 8.3 Frame rate & draw load (same runs as above)

| View | FPS | Draw calls | Triangles | Geometries / textures |
| --- | --- | --- | --- | --- |
| Desktop intro (Mode A, 1440×900) | 60.1–60.2 | 351 | 321,608 | 132 / 28 |
| Desktop exploded (Mode C) | 59.4–60.1 | 477–491 | 3.63–3.81 M | 170 / 28 |
| Desktop ground floor isolated (Mode B) | 60.0–60.2 | 130 | 735,238 | 167 / 28 |
| Desktop fourth floor isolated (Mode B) | 60.0–60.2 | 118 | 1,135,534 | 167 / 28 |
| Desktop finale (Mode A) | 59.9–60.1 | 522 | 3.89 M | 172 / 28 |
| Mobile 390×844 (latest run) | 60.0–60.3 | — | — | — |

All values are at the 60 Hz vsync cap on the RTX 4050 Laptop GPU; repeated runs land at 59.4–60.3 fps.

**QA log:** `qa_desktop.log`, `qa_mobile.log`, `lint.log`, `build.log` in the session temp folder (`C:\Users\M Karthik\AppData\Local\Temp\opencode\`).

---

## 9. Lint & build

- `npm run lint` (oxlint) → **exit 0**, 0 errors, 13 warnings — all `react(immutability)` / `react(refs)` advisories for deliberate React Three Fiber scene-graph mutation in `useFrame` / `useLayoutEffect` (camera, layer refs, instanced batches, clip planes). No unused-variable, hook-order or syntax findings.
- `npm run build` (Vite 8 / Rolldown) → **exit 0**, built in ~1.8 s. `dist/assets/index-*.js` 1,526.82 kB (gzip 442.57 kB), `dist/assets/index-*.css` 38.53 kB (gzip 10.74 kB). The only warning is Vite's pre-existing "chunks larger than 500 kB" notice for the single three.js bundle.

---

## 10. Screenshot index (`reports/screenshots/`, 31 files)

**Final walkthrough — Desktop 1440 × 900** (scroll fraction in brackets):

| File | Shows |
| --- | --- |
| `intro_1440x900.png` | [0.000] Mode A — Meridian House hero, full building + roofscape + landscape |
| `mode-c-exploded_1440x900.png` | [0.156] Mode C — five storeys lifted apart, level labels, roofless |
| `floor0_1440x900.png` | [0.290] Mode B — Ground Floor "Arrival & Operations" isolated |
| `floor1-isolated_1440x900.png` | [0.438] Mode B — First Floor "Work & Collaboration" isolated |
| `floor2-blueprint_1440x900.png` | [0.592] Blueprint phase of Floor 2 |
| `floor2-built_1440x900.png` | [0.625] Floor 2 after the blueprint → built morph |
| `floor3-social_1440x900.png` | [0.750] Mode B — Third Floor "The Social Floor" |
| `floor4-executive_1440x900.png` | [0.897] Mode B — Fourth Floor "The Executive Level" |
| `finale_1440x900.png` | [0.995] Mode A — "One Coherent Whole", rebuilt building + 5 floor buttons |

**Final walkthrough — Mobile 390 × 844** (same nine scroll positions): `intro_390x844.png`, `mode-c-exploded_390x844.png`, `floor0-isolated_390x844.png`, `floor1-isolated_390x844.png`, `floor2-blueprint_390x844.png`, `floor2-built_390x844.png`, `floor3-social_390x844.png`, `floor4-executive_390x844.png`, `finale_390x844.png` (bottom-sheet captions, compact toolbar, Orbit button).

**Interaction evidence — desktop 1440 × 900**

| File | Shows |
| --- | --- |
| `qa-desktop-layer-panel_1440x900.png` | Exploded view with "Stack 04 layers" ON — fourth storey fanned, Level 04 layer panel |
| `qa-desktop-layer-isolated-walls_1440x900.png` | "Walls & partitions" isolated — only slab + walls of the fourth storey shown, row active |
| `qa-desktop-plan-cut_1440x900.png` | Mode B First Floor with **Plan cut** active (walls/glazing cut ~1.35 m above finished floor) |
| `qa-desktop-room-inspection_1440x900.png` | Room inspection mode on Reception & Lobby with asset chips + "Exit room inspection" |
| `qa-desktop-orbited_1440x900.png` | Isolated floor orbited by mouse drag |
| `qa-desktop-zoomed_1440x900.png` | Isolated floor after wheel zoom-in |

**Interaction evidence — mobile 390 × 844**

| File | Shows |
| --- | --- |
| `qa-mobile-exploded_390x844.png` | Mode C on mobile before stacking — "Stack 04 layers" button, 5 level labels, bottom sheet |
| `qa-mobile-layer-panel_390x844.png` | Stack ON on mobile — right-hand layer panel, no overlap with toolbar, labels or caption |
| `qa-mobile-floor0-isolated_390x844.png` | Mode B ground floor with chips, Plan cut and compact Orbit button |
| `qa-mobile-plan-cut_390x844.png` | Plan cut active on mobile |
| `qa-mobile-orbited_390x844.png` | Isolated floor after touch-drag orbit |
| `qa-mobile-floor3-isolated_390x844.png` | Floor chip 03 → third floor isolated at y = 10.8 |
| `qa-mobile-room-inspection_390x844.png` | Room inspection panel docked inside the mobile viewport |

---

## 11. Known limitations / notes

- **Intel UHD iGPU:** not re-measured in this pass (the headless Chrome runs above bound to the RTX 4050). The earlier bottleneck pass measured 8.2 fps overview / 6.1 fps floor-isolated on the Intel UHD and documented the optimizations that remain in place (decimated GLBs, distance LOD, shadow trimming, cheaper standard materials, hard-hidden non-focused storeys). The RTX 4050 holds the 60 fps target in every mode; an Intel UHD 30+ fps figure is not claimed.
- **Isolation by design** hides non-isolated floors completely (true visibility) rather than ghosting them; that is the requested Mode B behaviour. In Modes A/C around the exploded section, floors outside the exploded stack use the existing eased presence transition.
- **Portrait camera fit:** the isolated-floor framing on 390 px portrait sits farther back (~116 m) to fit the 30 × 20 m plate; `maxDistance` 130 m keeps orbit free.
- **Blueprint labels on desktop:** at 1440 × 900 the three blueprint callouts on Floor 2 sit close to the left caption scrim; they remain legible and do not overlap the caption text, but the scrim does soften their left edge.
- **Transient 404 note:** one intermediate QA run right after the headless browser was restarted logged a single transient 404 (not reproducible). Both subsequent full runs (desktop + mobile) recorded `NETBAD []` and 0 console errors, and an explicit `<link rel="icon">` was added to remove the only plausible root-level auto-request (`/favicon.ico`).
- **Assets:** the 40 GLBs are geometry-only and shaded by in-site PBR presets; raw generation archives remain under `reports/glb_source/` (git-ignored). No asset was regenerated or replaced in this pass.
- `scripts/dev/qa-functional.mjs` expects the dev server on `127.0.0.1:5173` and a headless Chrome with CDP on port 9334 (`CDP_PORT` / `QA_SHOTS` env vars override); it is a development tool and is not part of the production bundle.
