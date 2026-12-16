/**
 * Generate reports/placement-report.json from the real furniture layout code.
 *
 * Uses Vite's SSR module loader so the exact same ES modules the site runs
 * (src/lib/furniture.js + src/config/*) are evaluated in Node:
 *   node scripts/assets/placement_report.mjs
 */
import { createServer } from 'vite';
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const server = await createServer({ root: ROOT, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
try {
  const { FLOORS, BUILDING } = await server.ssrLoadModule('/src/config/buildingConfig.js');
  const { buildFurniture, FLOOR_Y, CEIL_Y } = await server.ssrLoadModule('/src/lib/furniture.js');
  const { ASSET_CATALOG, hasAsset } = await server.ssrLoadModule('/src/config/assetCatalog.js');

  let generation = null;
  const genPath = resolve(ROOT, 'reports/generation-report.json');
  if (existsSync(genPath)) generation = JSON.parse(readFileSync(genPath, 'utf8'));
  const qcPath = resolve(ROOT, 'reports/reference_qc.json');
  const qc = existsSync(qcPath) ? JSON.parse(readFileSync(qcPath, 'utf8')) : null;

  const byFloor = {};
  const assetTotals = {};
  for (const floor of FLOORS) {
    const { prims, placements } = buildFurniture(floor.rooms, floor.id);
    const byAsset = {};
    const byRoom = {};
    for (const p of placements) {
      if (!hasAsset(p.asset)) continue; // only shipped GLBs are rendered
      const meta = ASSET_CATALOG[p.asset];
      const a = (byAsset[p.asset] ||= { asset: p.asset, label: meta.label, category: meta.category, material: p.material || meta.material, count: 0, instances: [] });
      a.count += 1;
      a.instances.push({ x: p.x, y: p.y, z: p.z, rot: +p.rot.toFixed(3), size: p.size, sx: p.sx, sy: p.sy, sz: p.sz, roomId: p.roomId, room: p.room });
      const rk = p.room || 'Unassigned';
      const r = (byRoom[rk] ||= { room: rk, roomId: p.roomId, count: 0, assets: {} });
      r.count += 1;
      r.assets[p.asset] = (r.assets[p.asset] || 0) + 1;
      const t = (assetTotals[p.asset] ||= { asset: p.asset, label: meta.label, category: meta.category, floors: [], count: 0 });
      if (!t.floors.includes(floor.id)) t.floors.push(floor.id);
      t.count += 1;
    }
    byFloor[floor.id] = {
      floorId: floor.id,
      name: floor.name,
      spaces: floor.rooms.length,
      primitive_instances: prims.length,
      glb_instances: placements.filter((p) => hasAsset(p.asset)).length,
      glb_assets: Object.keys(byAsset).sort(),
      byAsset,
      byRoom: Object.values(byRoom),
    };
  }

  // ------------------------------------------------------------------
  // Automated placement audit: room-bounds + footprint overlaps
  // ------------------------------------------------------------------
  const FIT_AXIS = { width: 0, height: 1, depth: 2 };
  const WALL_MOUNTED = new Set(['wall-art', 'wall-clock', 'wall-dustbin']);
  const ARCH = new Set(['architecture']);
  function dims(p) {
    const meta = ASSET_CATALOG[p.asset];
    const ext = generation?.assets?.[p.asset]?.extent_xyz || [1, 1, 1];
    const fit = FIT_AXIS[meta.fit || 'height'];
    const n = ext.map((v) => v / (ext[fit] || 1));
    const w = n[0] * p.size * (p.sx ?? 1);
    const h = n[1] * p.size * (p.sy ?? 1);
    const d = n[2] * p.size * (p.sz ?? 1);
    const c = Math.abs(Math.cos(p.rot || 0));
    const s = Math.abs(Math.sin(p.rot || 0));
    return { w, h, d, bw: w * c + d * s, bd: w * s + d * c };
  }
  const audit = { out_of_room: [], overlaps: [], notes: [] };
  for (const floor of FLOORS) {
    const { placements } = buildFurniture(floor.rooms, floor.id);
    const live = placements.filter((p) => hasAsset(p.asset));
    const roomById = new Map(floor.rooms.map((r) => [r.id, r]));
    const solid = [];
    for (const p of live) {
      const meta = ASSET_CATALOG[p.asset];
      const dm = dims(p);
      const rec = { asset: p.asset, roomId: p.roomId, room: p.room, x: p.x, z: p.z, y: p.y, w: +dm.w.toFixed(2), h: +dm.h.toFixed(2), d: +dm.d.toFixed(2) };
      // room-bounds check for free-standing furniture / decor / equipment
      if (p.roomId && !ARCH.has(meta.category) && !WALL_MOUNTED.has(p.asset) && meta.category !== 'lighting') {
        const room = roomById.get(p.roomId);
        if (room) {
          const wall = 0.06;
          const minX = room.x + wall, maxX = room.x + room.w - wall;
          const minZ = room.z + wall, maxZ = room.z + room.d - wall;
          const ox = Math.max(0, Math.min(p.x + dm.bw / 2, maxX) - Math.max(p.x - dm.bw / 2, minX));
          const oz = Math.max(0, Math.min(p.z + dm.bd / 2, maxZ) - Math.max(p.z - dm.bd / 2, minZ));
          const outside = dm.bw * dm.bd - ox * oz;
          if (outside > 0.04) {
            audit.out_of_room.push({ floor: floor.id, ...rec, outside_m2: +outside.toFixed(2), room_bounds: [room.x, room.z, room.x + room.w, room.z + room.d] });
          }
        }
      }
      if (meta.category === 'furniture' || meta.category === 'decor' || meta.category === 'equipment') {
        const y0 = meta.anchor === 'top' ? p.y - dm.h : meta.anchor === 'center' ? p.y - dm.h / 2 : p.y;
        solid.push({ ...rec, y0, y1: y0 + dm.h });
      }
    }
    // pairwise footprint overlap (only when vertical extents also intersect)
    for (let i = 0; i < solid.length; i++) {
      for (let j = i + 1; j < solid.length; j++) {
        const a = solid[i], b = solid[j];
        if (a.roomId !== b.roomId) continue;
        const yOverlap = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
        if (yOverlap < 0.06) continue;
        // Desk-top equipment (monitor/laptop) sits above the seat and in front
        // of a chair back; AABB intersection there is not a real collision.
        const DESKTOP = new Set(['monitor', 'laptop']);
        const CHAIRS = new Set(['office-chair', 'executive-chair', 'visitor-chair', 'meeting-chair', 'cafeteria-chair', 'lounge-chair']);
        if ((DESKTOP.has(a.asset) && CHAIRS.has(b.asset)) || (DESKTOP.has(b.asset) && CHAIRS.has(a.asset))) continue;
        const ox = Math.min(a.x + a.w / 2, b.x + b.w / 2) - Math.max(a.x - a.w / 2, b.x - b.w / 2);
        const oz = Math.min(a.z + a.d / 2, b.z + b.d / 2) - Math.max(a.z - a.d / 2, b.z - b.d / 2);
        // use axis-aligned rotated extents for a conservative bound
        const ax = Math.min(a.x + a.bw / 2, b.x + b.bw / 2) - Math.max(a.x - a.bw / 2, b.x - b.bw / 2);
        const az = Math.min(a.z + a.bd / 2, b.z + b.bd / 2) - Math.max(a.z - a.bd / 2, b.z - b.bd / 2);
        if (ox > 0.01 && oz > 0.01) {
          audit.overlaps.push({ floor: floor.id, roomId: a.roomId, a: a.asset, b: b.asset, at: [a.x, a.z], area_m2: +(ox * oz).toFixed(3), conservative_aabb_overlap: ax > 0 && az > 0 });
        }
      }
    }
  }
  audit.out_of_room.sort((a, b) => b.outside_m2 - a.outside_m2);
  audit.overlaps.sort((a, b) => b.area_m2 - a.area_m2);
  audit.summary = { out_of_room: audit.out_of_room.length, overlaps: audit.overlaps.length };

  // catalog status (shipped vs pending/missing files)
  const catalog = Object.entries(ASSET_CATALOG).map(([id, m]) => ({
    id, label: m.label, category: m.category, shipped: m.shipped === true,
    fit: m.fit, size_m: m.size, anchor: m.anchor, material: m.material,
    file: m.file,
  }));

  const placedIds = new Set(Object.keys(assetTotals));
  const notPlaced = catalog.filter((c) => c.shipped && !placedIds.has(c.id)).map((c) => c.id);
  const skipped = generation
    ? Object.entries(generation.assets).filter(([, r]) => r.status === 'skipped_reference_flagged' || r.status === 'failed' || r.status === 'pending').map(([id, r]) => ({ id, status: r.status, reason: r.error || r.skip_reason || r.reference_qc?.verdict || null }))
    : [];

  const out = {
    generated_at: new Date().toISOString(),
    coordinate_system: {
      units: 'metres',
      floor_local: true,
      y_zero: 'slab underside (room floor top surface at FLOOR_Y = ' + FLOOR_Y.toFixed(3) + ' m)',
      ceiling_plane_y: CEIL_Y,
      rotation: 'yaw around +Y, front of model faces +Z at rot = 0',
    },
    building: { width: BUILDING.width, depth: BUILDING.depth, floors: BUILDING.floors, floorHeight: BUILDING.floorHeight, slab: BUILDING.slab, wallHeight: BUILDING.wallHeight },
    rules: [
      'Chairs/sofas/plants are placed by the room layout kit at the same positions as the original procedural furniture, sized from src/config/assetCatalog.js (chair height 0.86-1.08 m, sofa width 2.1-2.4 m).',
      'Architectural GLBs: elevator-door seated in the lift-core south face (slimmed in Z to 0.46x so it protrudes ~0.1 m into the hall); interior-door only in solid partitions, never in glass or open rooms; lintels added above solid doorways (2.2 m clear).',
      'Columns placed only on the ground floor lobby flanks at (-4.2, 8.72) and (4.2, 8.72), checked against reception desk, rugs, planters and glazing.',
      'Ceiling lights / pendants are top-anchored at the ceiling plane (3.22 m); pendants scale with the requested drop.',
      'Instances on non-focused floors are faded by BuildingFloor; GLB materials are per-floor and registered with the fade registry.',
      'Placements with missing or invalid references keep their original procedural furniture (hasAsset(id) returns false).',
    ],
    total_glb_instances: Object.values(assetTotals).reduce((s, a) => s + a.count, 0),
    total_distinct_assets_placed: assetTotals ? Object.keys(assetTotals).length : 0,
    asset_totals: Object.values(assetTotals).sort((a, b) => a.category.localeCompare(b.category) || a.asset.localeCompare(b.asset)),
    floors: byFloor,
    catalog,
    shipped_not_placed: notPlaced,
    not_generated: skipped,
    reference_qc_summary: qc?.summary || null,
    audit,
  };
  const dest = resolve(ROOT, 'reports/placement-report.json');
  writeFileSync(dest, JSON.stringify(out, null, 2));
  console.log('wrote', dest, '| glb instances:', out.total_glb_instances, '| distinct assets:', out.total_distinct_assets_placed);
  for (const [id, f] of Object.entries(byFloor)) console.log(`  floor ${id}: ${f.glb_instances} GLB instances across ${f.glb_assets.length} assets (${f.glb_assets.join(', ')})`);
  if (notPlaced.length) console.log('shipped but not placed:', notPlaced.join(', '));
  console.log(`audit: ${audit.summary.out_of_room} out-of-room, ${audit.summary.overlaps} overlapping pairs`);
  for (const o of audit.out_of_room.slice(0, 12)) console.log(`  out-of-room f${o.floor} ${o.asset} @${o.room} (${o.x},${o.z}) ${o.w}x${o.d} outside ${o.outside_m2} m2`);
  for (const o of audit.overlaps.slice(0, 12)) console.log(`  overlap f${o.floor} ${o.a} x ${o.b} @${o.roomId} (${o.at}) ${o.area_m2} m2`);
} finally {
  await server.close();
}
