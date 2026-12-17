import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BUILDING } from '../config/buildingConfig';
import { METERS_PER_REPEAT } from './textures';

export function boxAt(size, position, euler = [0, 0, 0]) {
  const g = new THREE.BoxGeometry(...size);
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(...position),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...euler)),
    new THREE.Vector3(1, 1, 1),
  );
  g.applyMatrix4(m);
  return g;
}

export function merge(geoms) {
  const list = geoms.filter(Boolean);
  if (!list.length) return null;
  const merged = mergeGeometries(list, false);
  list.forEach((g) => g.dispose());
  return merged;
}

/* ------------------------------------------------------------------ */
/* Slabs                                                              */
/* ------------------------------------------------------------------ */

export function slabGeometry(thickness = BUILDING.slab, holes = []) {
  const { minX, maxX, minZ, maxZ } = BUILDING.bounds;
  const shape = new THREE.Shape();
  shape.moveTo(minX, -minZ);
  shape.lineTo(maxX, -minZ);
  shape.lineTo(maxX, -maxZ);
  shape.lineTo(minX, -maxZ);
  shape.closePath();
  holes.forEach((h) => {
    const p = new THREE.Path();
    const x0 = h.x;
    const x1 = h.x + h.w;
    const z0 = h.z;
    const z1 = h.z + h.d;
    p.moveTo(x0, -z0);
    p.lineTo(x1, -z0);
    p.lineTo(x1, -z1);
    p.lineTo(x0, -z1);
    p.closePath();
    shape.holes.push(p);
  });
  const g = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

export function coreHoles() {
  const { elevator, stair } = BUILDING.core;
  return [elevator, stair];
}

/* ------------------------------------------------------------------ */
/* Room floors & outlines                                              */
/* ------------------------------------------------------------------ */

export function roomFloorGeometry(w, d, finish) {
  const g = new THREE.PlaneGeometry(w, d);
  g.rotateX(-Math.PI / 2);
  const m = METERS_PER_REPEAT[finish] ?? 2.5;
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * (w / m), uv.getY(i) * (d / m));
  }
  uv.needsUpdate = true;
  return g;
}

export function roomOutline(w, d) {
  const hw = w / 2;
  const hd = d / 2;
  return [
    [-hw, 0, -hd],
    [hw, 0, -hd],
    [hw, 0, hd],
    [-hw, 0, hd],
  ];
}

/* ------------------------------------------------------------------ */
/* Interior walls                                                      */
/* ------------------------------------------------------------------ */

const round2 = (n) => Math.round(n * 100) / 100;

function edgeOf(room, side) {
  const x0 = room.x;
  const z0 = room.z;
  const x1 = room.x + room.w;
  const z1 = room.z + room.d;
  switch (side) {
    case 'n':
      return [
        [x0, z0],
        [x1, z0],
      ];
    case 's':
      return [
        [x0, z1],
        [x1, z1],
      ];
    case 'w':
      return [
        [x0, z0],
        [x0, z1],
      ];
    default:
      return [
        [x1, z0],
        [x1, z1],
      ];
  }
}

const edgeKey = (a, b) => {
  const A = `${round2(a[0])},${round2(a[1])}`;
  const B = `${round2(b[0])},${round2(b[1])}`;
  return A < B ? `${A}|${B}` : `${B}|${A}`;
};

function autoDoorSide(room) {
  const sides = ['n', 's', 'w', 'e'];
  let best = 's';
  let bestDist = Infinity;
  for (const side of sides) {
    const [a, b] = edgeOf(room, side);
    const mx = (a[0] + b[0]) / 2;
    const mz = (a[1] + b[1]) / 2;
    const dist = mx * mx + mz * mz;
    if (dist < bestDist) {
      bestDist = dist;
      best = side;
    }
  }
  return best;
}

export function doorsOf(room) {
  if (room.enclosure === 'open') return [];
  if (room.doors) return room.doors;
  return [{ side: autoDoorSide(room), at: 0.5, width: room.enclosure === 'glass' ? 1.7 : 1.1 }];
}

/** Clear opening height of doorways in solid partitions (metres). */
export const DOOR_HEIGHT = 2.2;

/**
 * World-space placement of every doorway cut into a SOLID partition.
 * Front of the returned transform (+Z) faces out of the room.
 * Used to hang the Modly `interior-door` GLB inside the wall gap.
 */
export function doorPlacements(rooms) {
  const out = [];
  const seen = new Set();
  for (const room of rooms) {
    if (room.enclosure !== 'solid') continue;
    // lift / stair cores have their own Core geometry and elevator-door GLB
    if (room.kind === 'elevator' || room.kind === 'stair') continue;
    for (const door of doorsOf(room)) {
      const [a, b] = edgeOf(room, door.side);
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const dirX = (b[0] - a[0]) / len;
      const dirZ = (b[1] - a[1]) / len;
      const t = door.at * len;
      const x = round2(a[0] + dirX * t);
      const z = round2(a[1] + dirZ * t);
      const rot = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 }[door.side];
      const key = `${x}|${z}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ x, z, rot, width: door.width, roomId: room.id, roomName: room.name });
    }
  }
  return out;
}

/**
 * Collects every enclosed room edge once (shared walls are deduplicated),
 * subtracts door openings and returns merged geometry per material.
 */
export function buildRoomWalls(rooms, { wallHeight = BUILDING.wallHeight } = {}) {
  const edges = new Map();

  for (const room of rooms) {
    if (room.enclosure === 'open') continue;
    // The lift and stair cores are built by Core.jsx (shaft, stair flight,
    // doorway for the elevator-door GLB); skip their duplicate room walls.
    if (room.kind === 'elevator' || room.kind === 'stair') continue;
    const height = room.wallHeight ?? (room.enclosure === 'low' ? 1.15 : wallHeight);
    const doors = doorsOf(room);
    for (const side of ['n', 's', 'w', 'e']) {
      const [a, b] = edgeOf(room, side);
      const key = edgeKey(a, b);
      let entry = edges.get(key);
      if (!entry) {
        entry = { a, b, gaps: [], style: room.enclosure, height };
        edges.set(key, entry);
      } else if (room.enclosure === 'solid') {
        entry.style = 'solid';
        entry.height = Math.max(entry.height, height);
      }
      for (const door of doors) {
        if (door.side !== side) continue;
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const t = door.at * len;
        // canonical direction may be flipped relative to this edge
        const sameDir =
          Math.abs(a[0] - entry.a[0]) < 0.01 && Math.abs(a[1] - entry.a[1]) < 0.01;
        const tc = sameDir ? t : len - t;
        entry.gaps.push([tc - door.width / 2, tc + door.width / 2]);
      }
    }
  }

  const solid = [];
  const glass = [];
  const frame = [];
  const low = [];

  for (const entry of edges.values()) {
    const [a, b] = [entry.a, entry.b];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 0.1) continue;
    const dirX = (b[0] - a[0]) / len;
    const dirZ = (b[1] - a[1]) / len;
    const angle = Math.atan2(-dirZ, dirX);

    const gaps = entry.gaps
      .map(([g0, g1]) => [Math.max(0, g0), Math.min(len, g1)])
      .filter(([g0, g1]) => g1 > g0)
      .sort((p, q) => p[0] - q[0]);
    const merged = [];
    for (const g of gaps) {
      const last = merged[merged.length - 1];
      if (last && g[0] <= last[1] + 0.01) last[1] = Math.max(last[1], g[1]);
      else merged.push([...g]);
    }

    const spans = [];
    let cursor = 0;
    for (const [g0, g1] of merged) {
      if (g0 > cursor + 0.05) spans.push([cursor, g0]);
      cursor = Math.max(cursor, g1);
    }
    if (len - cursor > 0.05) spans.push([cursor, len]);

    const h = entry.height;
    const y = BUILDING.slab + h / 2;

    for (const [s0, s1] of spans) {
      const sl = s1 - s0;
      const mid = (s0 + s1) / 2;
      const cx = a[0] + dirX * mid;
      const cz = a[1] + dirZ * mid;
      if (entry.style === 'glass' || entry.style === 'low') {
        const thick = 0.05;
        const glassH = entry.style === 'low' ? 1.1 : h - 0.08;
        glass.push(
          boxAt([sl, glassH, thick], [cx, BUILDING.slab + glassH / 2, cz], [0, angle, 0]),
        );
        frame.push(boxAt([0.06, h, 0.07], [a[0] + dirX * s0, y, a[1] + dirZ * s0], [0, angle, 0]));
        frame.push(boxAt([0.06, h, 0.07], [a[0] + dirX * s1, y, a[1] + dirZ * s1], [0, angle, 0]));
        frame.push(boxAt([sl, 0.06, 0.08], [cx, BUILDING.slab + h - 0.03, cz], [0, angle, 0]));
        frame.push(boxAt([sl, 0.05, 0.08], [cx, BUILDING.slab + 0.03, cz], [0, angle, 0]));
        const mullions = Math.floor(sl / 1.6);
        for (let i = 1; i <= mullions; i++) {
          const t = s0 + (sl * i) / (mullions + 1);
          frame.push(
            boxAt(
              [0.05, h, 0.06],
              [a[0] + dirX * t, y, a[1] + dirZ * t],
              [0, angle, 0],
            ),
          );
        }
      } else {
        solid.push(boxAt([sl, h, BUILDING.wallThickness], [cx, y, cz], [0, angle, 0]));
      }
    }

    // Lintels above doorways in solid partitions so the opening is door-sized
    // (2.2 m clear) instead of a full-height slot.
    if (entry.style === 'solid' && h > DOOR_HEIGHT + 0.12) {
      const lintelH = h - DOOR_HEIGHT;
      for (const [g0, g1] of merged) {
        const gw = g1 - g0;
        if (gw < 0.6 || gw > 2.4) continue;
        const mid = (g0 + g1) / 2;
        solid.push(
          boxAt(
            [gw, lintelH, BUILDING.wallThickness],
            [a[0] + dirX * mid, BUILDING.slab + DOOR_HEIGHT + lintelH / 2, a[1] + dirZ * mid],
            [0, angle, 0],
          ),
        );
      }
    }
  }

  return {
    solid: merge(solid),
    glass: merge(glass),
    frame: merge(frame),
    low: merge(low),
  };
}

/* ------------------------------------------------------------------ */
/* Facade                                                              */
/* ------------------------------------------------------------------ */

/**
 * One storey of curtain wall. Returns merged concrete (piers, spandrels),
 * metal framing (mullions, fins, slab lips) and one glass geometry per side
 * so the cutaway can fade the facade facing the camera.
 *
 * Design language (contemporary commercial office):
 *  - warm light-grey stone piers at the structural bays, slim dark metal
 *    mullions splitting each bay into two panes,
 *  - a stone spandrel with a shadow reveal and a projecting slab-edge lip,
 *  - a charcoal head beam with a thin metal fascia,
 *  - glass recessed behind the fin plane so the facade reads with depth.
 * The ground storey gets a taller, more generous lobby glazing.
 */
export function buildFacade(floorIndex, { entrance = false } = {}) {
  const { width, depth, floorHeight } = BUILDING;
  const concrete = [];
  const glassSides = [[], [], [], []]; // s, n, e, w
  const frame = [];
  const lobby = floorIndex === 0;

  const sides = [
    { id: 0, len: width, axis: 'x', fixed: depth / 2, normal: 1 },
    { id: 1, len: width, axis: 'x', fixed: -depth / 2, normal: -1 },
    { id: 2, len: depth, axis: 'z', fixed: width / 2, normal: 1 },
    { id: 3, len: depth, axis: 'z', fixed: -width / 2, normal: -1 },
  ];

  // Storey band heights
  const baseH = lobby ? 0.45 : 0.62; // stone spandrel at the storey base
  const headH = 0.34; // concrete head beam
  const glassH = floorHeight - baseH - headH - 0.1;

  for (const side of sides) {
    const bays = Math.round(side.len / BUILDING.grid[side.axis === 'x' ? 'x' : 'z']);
    const bayW = side.len / bays;
    const along = (t, y, w, h, d) =>
      side.axis === 'x' ? boxAt([w, h, d], [t, y, side.fixed]) : boxAt([d, h, w], [side.fixed, y, t]);

    // Structural piers at bay lines
    for (let i = 0; i <= bays; i++) {
      const t = -side.len / 2 + i * bayW;
      concrete.push(along(t, floorHeight / 2, 0.44, floorHeight, 0.62));
      // dark metal reveal strips either side of each pier
      for (const s of [-1, 1]) {
        frame.push(along(t + s * 0.27, floorHeight / 2, 0.05, floorHeight - 0.2, 0.68));
      }
    }

    // Base spandrel (stone) + shadow reveal + projecting slab lip
    concrete.push(along(0, baseH / 2, side.len, baseH, 0.34));
    frame.push(along(0, baseH + 0.045, side.len, 0.09, 0.05)); // shadow gap
    frame.push(along(0, baseH - 0.02, side.len, 0.1, 0.54)); // slab-edge lip
    // Head beam + fascia
    concrete.push(along(0, floorHeight - headH / 2, side.len, headH, 0.42));
    frame.push(along(0, floorHeight - headH - 0.05, side.len, 0.1, 0.48));

    for (let i = 0; i < bays; i++) {
      const t = -side.len / 2 + i * bayW;
      const isEntrance = entrance && side.id === 0 && Math.abs(t) < 4.5;
      if (isEntrance) continue;
      // central mullion + per-pane glass (recessed 0.12 behind the fin plane)
      frame.push(along(t, baseH + glassH / 2 + 0.05, 0.07, glassH, 0.2));
      const paneW = (bayW - 0.44 - 0.07) / 2 - 0.03;
      for (const s of [-1, 1]) {
        const cx = t + s * (paneW / 2 + 0.05);
        glassSides[side.id].push(along(cx, baseH + glassH / 2 + 0.05, paneW, glassH, 0.05));
      }
      // horizontal transom on upper storeys only
      if (!lobby) {
        frame.push(along(t + bayW / 2 - 0.2, baseH + glassH * 0.64, bayW - 0.5, 0.05, 0.12));
      }
    }
  }

  if (entrance) {
    // Entrance composition: deep canopy with fascia and soffit, two piers,
    // a tall lobby glazing plane and an entrance portal with doors.
    const zF = depth / 2;
    // canopy
    concrete.push(boxAt([9.4, 0.16, 3.1], [0, 3.62, zF + 1.45]));
    frame.push(boxAt([9.4, 0.34, 0.1], [0, 3.5, zF + 3.0]));
    frame.push(boxAt([0.1, 0.34, 3.1], [-4.65, 3.5, zF + 1.45]));
    frame.push(boxAt([0.1, 0.34, 3.1], [4.65, 3.5, zF + 1.45]));
    // canopy soffit light coves (metal strips)
    for (const x of [-3.2, -1.6, 0, 1.6, 3.2]) {
      frame.push(boxAt([0.7, 0.04, 0.16], [x, 3.52, zF + 2.4]));
    }
    // entrance piers
    concrete.push(boxAt([0.42, 3.6, 0.62], [-4.45, 1.8, zF]));
    concrete.push(boxAt([0.42, 3.6, 0.62], [4.45, 1.8, zF]));
    // lobby glazing (tall)
    glassSides[0].push(boxAt([8.4, 3.0, 0.04], [0, 1.75, zF]));
    // portal frame
    frame.push(boxAt([5.6, 0.1, 0.14], [0, 3.2, zF]));
    frame.push(boxAt([0.1, 3.2, 0.14], [-2.8, 1.6, zF]));
    frame.push(boxAt([0.1, 3.2, 0.14], [2.8, 1.6, zF]));
    // door mullions
    for (const x of [-1.4, 0, 1.4]) {
      frame.push(boxAt([0.07, 2.5, 0.12], [x, 1.25, zF]));
    }
    // canopy support columns
    for (const x of [-4.2, 4.2]) {
      frame.push(boxAt([0.16, 3.45, 0.16], [x, 1.72, zF + 2.75]));
    }
    // signage band over the doors (charcoal plate + brass inlay line)
    frame.push(boxAt([3.2, 0.46, 0.06], [0, 3.0, zF + 0.02]));
    concrete.push(boxAt([2.9, 0.03, 0.02], [0, 2.94, zF + 0.06]));
  }

  return {
    concrete: merge(concrete),
    glass: glassSides.map((g) => merge(g)),
    frame: merge(frame),
  };
}

/* ------------------------------------------------------------------ */
/* Core: stair + lift                                                  */
/* ------------------------------------------------------------------ */

export function stairGeometry() {
  const { stair } = BUILDING.core;
  const steps = [];
  const risers = 20;
  const rise = BUILDING.floorHeight / risers;
  const flights = 2;
  const stepsPerFlight = risers / flights;
  const stepDepth = (stair.d - 0.9) / stepsPerFlight;
  const flightWidth = 1.35;
  const x0 = stair.x + 0.25;
  const z0 = stair.z + 0.2;

  for (let f = 0; f < flights; f++) {
    for (let i = 0; i < stepsPerFlight; i++) {
      const n = f * stepsPerFlight + i;
      const y = (n + 1) * rise;
      const z =
        f === 0
          ? z0 + i * stepDepth
          : z0 + (stepsPerFlight - 1 - i) * stepDepth + 0.9;
      const x = f === 0 ? x0 : x0 + flightWidth + 0.05;
      steps.push(boxAt([flightWidth, rise, stepDepth + 0.02], [x + flightWidth / 2, y - rise / 2, z]));
    }
  }
  // landing
  steps.push(
    boxAt(
      [stair.w - 0.5, rise, 0.95],
      [stair.x + stair.w / 2, BUILDING.floorHeight / 2 + rise / 2, stair.z + stair.d - 0.45],
    ),
  );
  // stringers / balustrade
  for (const side of [0, 1]) {
    const x = stair.x + 0.3 + side * (stair.w - 0.9);
    steps.push(boxAt([0.04, 0.9, stair.d - 0.4], [x, BUILDING.floorHeight * 0.5, stair.z + stair.d / 2]));
  }
  return merge(steps);
}

export function liftGeometry() {
  const { elevator } = BUILDING.core;
  const walls = [];
  const t = 0.16;
  const h = BUILDING.floorHeight - 0.1;
  const { x, z, w, d } = elevator;
  walls.push(boxAt([w, h, t], [x + w / 2, h / 2, z + t / 2]));
  walls.push(boxAt([w, h, t], [x + w / 2, h / 2, z + d - t / 2]));
  walls.push(boxAt([t, h, d], [x + t / 2, h / 2, z + d / 2]));
  walls.push(boxAt([t, h, d], [x + w - t / 2, h / 2, z + d / 2]));
  // South face: a doorway wide enough for the Modly elevator-door model
  // (1.55 m) flanked by wall piers, with a lintel above the 2.2 m opening.
  const doorW = 1.55;
  const openH = 2.2 + BUILDING.slab;
  const sideW = (w - doorW) / 2;
  const zS = z + d - t / 2;
  walls.push(boxAt([sideW, h, t], [x + sideW / 2, h / 2, zS]));
  walls.push(boxAt([sideW, h, t], [x + w - sideW / 2, h / 2, zS]));
  walls.push(boxAt([doorW, h - openH, t], [x + w / 2, openH + (h - openH) / 2, zS]));
  // fallback lift doors on the south face (replaced by the Modly elevator-door
  // GLB when it is available; see AssetInstances / Core)
  const leafW = 0.72;
  return {
    shaft: merge(walls),
    doors: merge([
      boxAt([leafW, 2.2, 0.06], [x + w / 2 - leafW / 2 - 0.01, 1.1 + BUILDING.slab, zS]),
      boxAt([leafW, 2.2, 0.06], [x + w / 2 + leafW / 2 + 0.01, 1.1 + BUILDING.slab, zS]),
    ]),
    // south face plane, used to seat the elevator-door model
    face: { x: x + w / 2, z: z + d, width: w, height: h },
  };
}

/* ------------------------------------------------------------------ */
/* Bedrock / site                                                      */
/* ------------------------------------------------------------------ */

export function siteGeometry() {
  const g = new THREE.CircleGeometry(70, 64);
  g.rotateX(-Math.PI / 2);
  return g;
}
