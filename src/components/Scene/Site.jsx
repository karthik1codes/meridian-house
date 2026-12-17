import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { merge, uvBoxAt, boxAt } from '../../lib/geometry';
import {
  pavingTexture,
  graniteTexture,
  asphaltTexture,
  grassTexture,
  soilTexture,
  signTexture,
  floorTexture,
  foliageTexture,
  hedgeTexture,
  SITE_TILE,
  rng,
} from '../../lib/textures';

/**
 * Site & landscape masterplan around Meridian House.
 *
 * Hardscape
 *   - a large-format warm stone entrance plaza (z 10.45 .. 24.5) with granite
 *     axial inlay and cross bands, and a central reflecting pool on the axis
 *   - a drop-off road along the frontage (+z) with kerbs, edge lines and
 *     centre dashes, linked to the plaza by a dropped-kerb crossing
 *   - a west access drive to a rear staff car park with bay lines and wheel
 *     stops, plus a shaded stone walk along the east flank
 * Softscape
 *   - natural lawns, raised stone planting beds (soil, clipped hedge core,
 *     shrub domes, muted flowering clumps), smooth-canopy street trees
 *   - benches, slim lamp posts, bollards, gate piers, a perimeter wall and a
 *     stone monument sign reading MERIDIAN HOUSE
 *
 * Every bucket is merged into one geometry → the whole site is a couple of
 * dozen draw calls. Tiled materials use per-face UVs in metres (`uvBoxAt`).
 */
const S = 0.05; // top of hardscape / plaza

function addTree(b, x, z, s, seed) {
  const rand = rng(seed * 7919 + 17);
  const th = 2.9 * s;
  const tr = new THREE.CylinderGeometry(0.09 * s, 0.2 * s, th, 8);
  tr.translate(x, th / 2, z);
  b.trunk.push(tr);
  for (let i = 0; i < 4; i++) {
    const a = rand() * Math.PI * 2;
    const tilt = 0.5 + rand() * 0.4;
    const len = (1.3 + rand() * 0.7) * s;
    const br = new THREE.CylinderGeometry(0.035 * s, 0.08 * s, len, 5);
    br.translate(0, len / 2, 0);
    br.rotateZ(tilt);
    br.rotateY(a);
    br.translate(x, th * 0.66, z);
    b.trunk.push(br);
  }
  // Broad, smooth, overlapping canopy: a tall central mass ringed by lower
  // lobes of two foliage tones so the crown reads as layered foliage.
  const lobes = [
    [0.0, 4.05, 0.0, 1.78, 0],
    [1.25, 3.55, 0.3, 1.28, 1],
    [-1.2, 3.62, 0.42, 1.3, 0],
    [-0.3, 3.5, -1.22, 1.28, 1],
    [0.55, 3.48, 1.18, 1.22, 0],
    [1.02, 4.3, -0.88, 1.12, 1],
    [-0.95, 4.35, 0.85, 1.16, 1],
    [0.25, 5.12, -0.25, 1.18, 0],
    [-1.3, 4.05, -0.75, 1.02, 0],
    [0.92, 3.22, -0.45, 1.06, 0],
  ];
  for (const [dx, dy, dz, r, tone] of lobes) {
    const rr = r * s * (0.93 + rand() * 0.14);
    const g = new THREE.SphereGeometry(rr, 18, 12);
    g.scale(1.03, 0.86, 1.03);
    g.translate(
      x + (dx + (rand() - 0.5) * 0.3) * s,
      (dy + (rand() - 0.5) * 0.25) * s,
      z + (dz + (rand() - 0.5) * 0.3) * s,
    );
    (tone ? b.foliageB : b.foliageA).push(g);
  }
}

function buildSite() {
  const b = {
    paving: [],
    granite: [],
    asphalt: [],
    grass: [],
    soil: [],
    hedge: [],
    shrubA: [],
    shrubB: [],
    flower: [],
    trunk: [],
    foliageA: [],
    foliageB: [],
    metal: [],
    bronze: [],
    plain: [],
    timber: [],
    lamp: [],
    water: [],
    line: [],
    sign: [],
  };

  /** Flat tiled slab: top face at `top`. */
  const slab = (bucket, w, d, x, z, tile, top = S, thick = 0.06) =>
    b[bucket].push(uvBoxAt([w, thick, d], [x, top - thick / 2, z], tile));
  /** Plain box by material name. */
  const bx = (bucket, w, h, d, x, y, z, euler) => b[bucket].push(boxAt([w, h, d], [x, y, z], euler));

  /* ---------------------------------------------------------------- */
  /* 1. Entrance plaza                                                 */
  /* ---------------------------------------------------------------- */
  slab('paving', 22.0, 14.05, 0, 17.475, SITE_TILE.paving);
  // granite axial inlay + cross bands (non-overlapping segments)
  slab('granite', 1.8, 3.05, 0, 11.975, SITE_TILE.granite, S + 0.004, 0.05);
  slab('granite', 22.0, 0.5, 0, 13.75, SITE_TILE.granite, S + 0.004, 0.05);
  slab('granite', 22.0, 0.5, 0, 18.05, SITE_TILE.granite, S + 0.004, 0.05);
  slab('granite', 1.8, 6.2, 0, 21.4, SITE_TILE.granite, S + 0.004, 0.05);

  /* ---------------------------------------------------------------- */
  /* 2. Reflecting pool on the axis                                    */
  /* ---------------------------------------------------------------- */
  // stone coping frame (x ±3.0, z 14.0 .. 17.8)
  bx('plain', 0.18, 0.3, 3.8, -2.91, 0.15, 15.9);
  bx('plain', 0.18, 0.3, 3.8, 2.91, 0.15, 15.9);
  bx('plain', 5.64, 0.3, 0.18, 0, 0.15, 14.09);
  bx('plain', 5.64, 0.3, 0.18, 0, 0.15, 17.71);
  // dark basin floor + water sheet
  b.granite.push(uvBoxAt([5.64, 0.06, 3.64], [0, 0.1, 15.9], SITE_TILE.granite));
  bx('water', 5.64, 0.05, 3.64, 0, 0.225, 15.9);
  // stone spine rising from the water
  bx('plain', 0.95, 0.46, 2.9, 0, 0.39, 15.9);
  bx('bronze', 0.99, 0.03, 2.94, 0, 0.61, 15.9);

  /* ---------------------------------------------------------------- */
  /* 3. Roads, kerbs and markings                                      */
  /* ---------------------------------------------------------------- */
  // front drop-off road (z 25.3 .. 31.8)
  slab('asphalt', 120, 6.5, 0, 28.55, SITE_TILE.asphalt, 0.02, 0.07);
  // dropped-kerb crossing linking plaza to road
  slab('asphalt', 7.2, 1.15, 0, 24.95, SITE_TILE.asphalt, 0.035, 0.07);
  // front kerb (open at the crossing and at the west access drive)
  bx('plain', 38.2, 0.16, 0.24, -40.9, 0.01, 25.14);
  bx('plain', 12.7, 0.16, 0.24, -10.05, 0.01, 25.14);
  bx('plain', 56.3, 0.16, 0.24, 31.85, 0.01, 25.14);
  // far kerb
  bx('plain', 120, 0.16, 0.24, 0, 0.01, 31.94);
  // edge lines + centre dashes
  bx('line', 120, 0.012, 0.1, 0, 0.028, 26.05);
  bx('line', 120, 0.012, 0.1, 0, 0.028, 31.05);
  for (let x = -57; x <= 57; x += 6) bx('line', 2.6, 0.012, 0.13, x, 0.028, 28.55);

  // west access drive (x -21.6 .. -16.6) down to the rear car park
  slab('asphalt', 5.0, 48.8, -19.1, 0.9, SITE_TILE.asphalt, 0.025, 0.07);
  // drive → car park connector
  slab('asphalt', 7.6, 4.5, -12.8, -18.25, SITE_TILE.asphalt, 0.025, 0.07);

  // rear staff car park + service apron behind the core
  slab('asphalt', 18.2, 10.5, 0.1, -18.25, SITE_TILE.asphalt, 0.025, 0.07);
  slab('asphalt', 9.0, 2.8, 0, -11.65, SITE_TILE.asphalt, 0.03, 0.07);
  // bay lines (6 bays of 2.7 m) + end line
  for (let i = 0; i <= 6; i++) {
    const x = -8.4 + i * 2.7;
    bx('line', 0.08, 0.012, 5.0, x, 0.032, -19.4);
  }
  bx('line', 16.4, 0.012, 0.08, -0.3, 0.032, -16.9);
  // wheel stops
  for (let i = 0; i < 6; i++) {
    bx('plain', 1.65, 0.11, 0.16, -7.05 + i * 2.7, 0.085, -17.45);
  }

  // east pedestrian walk (x 15.6 .. 17.2) and west link from drive to plaza
  slab('paving', 1.6, 48.0, 16.4, 0.5, SITE_TILE.paving);
  slab('paving', 5.6, 1.6, -13.825, 19.8, SITE_TILE.paving);

  /* ---------------------------------------------------------------- */
  /* 4. Lawns (disjoint rectangles, top at 0.04)                       */
  /* ---------------------------------------------------------------- */
  const lawn = (w, d, x, z) => slab('grass', w, d, x, z, SITE_TILE.grass, 0.04, 0.08);
  // front lawns
  lawn(5.55, 8.55, -13.825, 14.725); // front-west (north of link path)
  lawn(5.55, 3.9, -13.825, 22.55); // front-west (south of link path)
  lawn(4.55, 14.05, 13.325, 17.475); // front-east
  // flank lawns
  lawn(18.4, 60.5, -30.8, -5.75); // west of the access drive
  lawn(5.0, 12.5, -19.1, -29.75); // rear-west corner behind the drive
  lawn(17.8, 34.8, 26.1, 7.1); // east flank
  lawn(17.8, 13.2, 26.1, -16.9); // east flank (north section)
  lawn(6.4, 13.2, 12.4, -16.9); // between car park and east walk
  // rear garden screen
  lawn(7.6, 2.7, -12.8, -11.65);
  lawn(7.6, 3.0, -12.8, -14.5);
  lawn(7.6, 3.0, -12.8, -22.0);
  lawn(51.6, 12.5, 9.2, -29.75);
  lawn(7.6, 12.5, -12.8, -29.75);

  /* ---------------------------------------------------------------- */
  /* 5. Planting beds                                                  */
  /* ---------------------------------------------------------------- */
  function bed(x0, x1, z0, z1, { seed = 1, flowers = 10 } = {}) {
    const rand = rng(seed * 131 + 5);
    const w = x1 - x0;
    const d = z1 - z0;
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const top = 0.42;
    const kw = 0.13;
    // stone kerb frame
    bx('plain', w, top, kw, cx, top / 2, z0 + kw / 2);
    bx('plain', w, top, kw, cx, top / 2, z1 - kw / 2);
    bx('plain', kw, top, d - kw * 2, x0 + kw / 2, top / 2, cz);
    bx('plain', kw, top, d - kw * 2, x1 - kw / 2, top / 2, cz);
    // soil infill (top 0.36)
    b.soil.push(uvBoxAt([w - kw * 2, 0.3, d - kw * 2], [cx, 0.21, cz], SITE_TILE.soil));
    const soilTop = 0.36;
    const alongX = w >= d;
    const hl = (alongX ? w : d) - 0.76;
    const shortAxis = alongX ? d : w;
    const hw = Math.min(shortAxis - 0.56, 1.15);
    if (hl > 0.6 && hw > 0.3) {
      // clipped hedge core (tiled leafy map)
      const hgt = 0.46;
      const hs = alongX ? [hl, hgt, hw] : [hw, hgt, hl];
      b.hedge.push(uvBoxAt(hs, [cx, soilTop + hgt / 2, cz], SITE_TILE.hedge));
      // soft shrub domes along the hedge
      const n = Math.max(3, Math.round(hl / 0.68));
      for (let i = 0; i < n; i++) {
        const t = -hl / 2 + ((i + 0.5) / n) * hl;
        const r = 0.32 + rand() * 0.13;
        const g = new THREE.SphereGeometry(r, 12, 9);
        g.scale(1.06, 0.8, 1.06);
        const off = (rand() - 0.5) * 0.16;
        if (alongX) g.translate(cx + t, soilTop + hgt + r * 0.36, cz + off);
        else g.translate(cx + off, soilTop + hgt + r * 0.36, cz + t);
        (rand() > 0.5 ? b.shrubA : b.shrubB).push(g);
      }
    }
    // muted flowering clumps on the visible soil margins
    for (let i = 0; i < flowers; i++) {
      const fx = x0 + 0.3 + rand() * (w - 0.6);
      const front = i % 2 === 0;
      const fz = front ? z0 + 0.3 + rand() * 0.28 : z1 - 0.3 - rand() * 0.28;
      const r = 0.075 + rand() * 0.06;
      const g = new THREE.SphereGeometry(r, 6, 4);
      g.scale(1.35, 0.68, 1.35);
      g.translate(fx, soilTop + r * 0.4, fz);
      b.flower.push(g);
    }
  }
  bed(-10.75, -9.9, 11.0, 23.9, { seed: 1, flowers: 18 });
  bed(9.9, 10.75, 11.0, 23.9, { seed: 2, flowers: 18 });
  bed(-9.3, -4.3, 14.25, 17.55, { seed: 3, flowers: 14 });
  bed(4.3, 9.3, 14.25, 17.55, { seed: 4, flowers: 14 });

  /* ---------------------------------------------------------------- */
  /* 6. Trees                                                          */
  /* ---------------------------------------------------------------- */
  const trees = [
    // front lawns
    [-13.9, 12.4, 1.0],
    [-13.6, 17.2, 0.9],
    [-13.8, 22.4, 0.85],
    [13.3, 12.6, 0.95],
    [13.2, 17.6, 0.9],
    [13.4, 22.0, 0.82],
    // east flank
    [23.0, 4.0, 1.05],
    [28.5, 12.5, 1.0],
    [23.5, 19.5, 0.92],
    [29.5, 21.5, 0.9],
    [27.0, -2.5, 0.95],
    [23.5, -16.0, 0.95],
    [30.5, -18.5, 1.0],
    // west flank
    [-27.5, 10.0, 1.05],
    [-32.0, 18.5, 1.0],
    [-26.5, 21.0, 0.9],
    [-31.0, -2.0, 0.95],
    [-26.5, -14.0, 0.95],
    [-33.0, 4.0, 1.0],
    // rear garden screen
    [-13.5, -22.0, 0.85],
    [-12.5, -28.0, 1.15],
    [-6.0, -30.0, 1.05],
    [1.0, -27.6, 1.2],
    [8.0, -30.2, 1.05],
    [15.0, -27.8, 1.1],
    [22.0, -30.0, 1.05],
    [29.5, -27.6, 1.1],
    [-19.1, -30.0, 1.1],
  ];
  trees.forEach(([x, z, s], i) => addTree(b, x, z, s, i + 1));

  /* ---------------------------------------------------------------- */
  /* 7. Benches, lamps, bollards, gate, wall, monument sign            */
  /* ---------------------------------------------------------------- */
  // backless timber-slat benches on stone supports, facing the pool
  for (const x of [-6.3, -2.95, 2.95, 6.3]) {
    const z = 19.9;
    for (const dz of [-0.23, -0.115, 0, 0.115, 0.23]) {
      bx('timber', 1.85, 0.055, 0.105, x, 0.4475, z + dz);
    }
    bx('plain', 0.16, 0.4, 0.52, x - 0.72, 0.2, z);
    bx('plain', 0.16, 0.4, 0.52, x + 0.72, 0.2, z);
  }

  // slim lamp posts (graphite pole, bronze arm, warm linear head)
  const lampPost = (x, z, dx, dz) => {
    bx('metal', 0.085, 4.05, 0.085, x, S + 2.025, z);
    bx('metal', 0.2, 0.06, 0.2, x, S + 0.03, z);
    bx('bronze', 0.06, 0.06, 0.62, x + dx * 0.28, 4.05, z + dz * 0.28, [0, Math.atan2(dx, dz), 0]);
    bx('lamp', 0.2, 0.06, 0.5, x + dx * 0.5, 4.0, z + dz * 0.5, [0, Math.atan2(dx, dz), 0]);
  };
  for (const x of [-9.3, 9.3]) {
    for (const z of [12.6, 22.6]) lampPost(x, z, x < 0 ? 1 : -1, 0);
  }
  lampPost(-24.5, 24.6, 0, 1);
  lampPost(22.5, 24.6, 0, 1);

  // bollards along the plaza frontage
  for (const x of [-9.2, -7.4, -5.6, 5.6, 7.4, 9.2]) {
    const g = new THREE.CylinderGeometry(0.072, 0.085, 0.95, 10);
    g.translate(x, S + 0.475, 24.15);
    b.metal.push(g);
  }

  // gate piers with bronze caps and warm lanterns
  for (const x of [-4.7, 4.7]) {
    bx('plain', 0.62, 2.0, 0.62, x, 1.0, 24.55);
    bx('bronze', 0.7, 0.07, 0.7, x, 2.035, 24.55);
    bx('lamp', 0.17, 0.28, 0.17, x, 2.24, 24.55);
    bx('metal', 0.23, 0.04, 0.23, x, 2.4, 24.55);
  }

  // perimeter wall: front wings, sides, rear — stone body with graphite coping
  const wall = (len, cx, cz, ry) => {
    bx('plain', len, 1.25, 0.28, cx, 0.625, cz, [0, ry, 0]);
    bx('metal', len, 0.06, 0.34, cx, 1.28, cz, [0, ry, 0]);
  };
  wall(28.4, -25.8, 24.72, 0); // front west wing
  wall(23.4, 23.3, 24.72, 0); // front east wing
  wall(60.82, -40.1, -5.69, Math.PI / 2); // west side
  wall(60.82, 35.1, -5.69, Math.PI / 2); // east side
  wall(75.2, -2.5, -36.1, 0); // rear
  for (const [x, z] of [
    [-11.6, 24.72],
    [11.6, 24.72],
    [-40.1, 24.72],
    [35.1, 24.72],
    [-40.1, -36.1],
    [35.1, -36.1],
  ]) {
    bx('plain', 0.5, 1.62, 0.5, x, 0.81, z);
    bx('metal', 0.58, 0.06, 0.58, x, 1.65, z);
  }

  // monument sign at the front-west lawn edge
  const sx = -14.2;
  const sz = 23.25;
  bx('plain', 3.0, 1.8, 0.42, sx, 0.9, sz);
  bx('bronze', 3.06, 0.06, 0.48, sx, 0.03, sz);
  bx('metal', 2.36, 0.98, 0.05, sx, 1.06, sz + 0.235);
  bx('bronze', 2.36, 0.025, 0.06, sx, 0.56, sz + 0.24);
  const sg = new THREE.PlaneGeometry(2.1, 0.525);
  sg.translate(sx, 1.09, sz + 0.266);
  b.sign.push(sg);

  const out = {};
  for (const [k, list] of Object.entries(b)) out[k] = merge(list);
  return out;
}

export default function Site() {
  const mats = useMemo(
    () => ({
      paving: new THREE.MeshStandardMaterial({
        map: pavingTexture(),
        roughness: 0.84,
        metalness: 0.02,
        envMapIntensity: 0.5,
      }),
      granite: new THREE.MeshStandardMaterial({
        map: graniteTexture(),
        roughness: 0.6,
        metalness: 0.04,
        envMapIntensity: 0.7,
      }),
      asphalt: new THREE.MeshStandardMaterial({
        map: asphaltTexture(),
        roughness: 0.93,
        metalness: 0,
        envMapIntensity: 0.25,
      }),
      grass: new THREE.MeshStandardMaterial({
        map: grassTexture(),
        roughness: 0.96,
        metalness: 0,
        envMapIntensity: 0.2,
      }),
      soil: new THREE.MeshStandardMaterial({ map: soilTexture(), roughness: 1, metalness: 0 }),
      hedge: new THREE.MeshStandardMaterial({
        map: hedgeTexture(),
        color: '#ffffff',
        roughness: 0.95,
        metalness: 0,
        envMapIntensity: 0.25,
      }),
      shrubA: new THREE.MeshStandardMaterial({
        map: hedgeTexture(),
        color: '#e3e8da',
        roughness: 0.92,
        metalness: 0,
        envMapIntensity: 0.25,
      }),
      shrubB: new THREE.MeshStandardMaterial({
        map: hedgeTexture(),
        color: '#aebba3',
        roughness: 0.92,
        metalness: 0,
        envMapIntensity: 0.25,
      }),
      flower: new THREE.MeshStandardMaterial({ color: '#b9785f', roughness: 0.85 }),
      trunk: new THREE.MeshStandardMaterial({ color: '#6b5745', roughness: 0.92 }),
      foliageA: new THREE.MeshStandardMaterial({
        map: foliageTexture(),
        color: '#eef0e6',
        roughness: 0.9,
        metalness: 0,
        envMapIntensity: 0.3,
      }),
      foliageB: new THREE.MeshStandardMaterial({
        map: foliageTexture(),
        color: '#bcc7b0',
        roughness: 0.9,
        metalness: 0,
        envMapIntensity: 0.3,
      }),
      metal: new THREE.MeshStandardMaterial({
        color: '#2c2f33',
        roughness: 0.42,
        metalness: 0.78,
        envMapIntensity: 1.0,
      }),
      bronze: new THREE.MeshStandardMaterial({
        color: '#b08f65',
        roughness: 0.3,
        metalness: 0.86,
        envMapIntensity: 1.1,
      }),
      plain: new THREE.MeshStandardMaterial({
        color: '#c4bbab',
        roughness: 0.86,
        metalness: 0.02,
        envMapIntensity: 0.45,
      }),
      timber: new THREE.MeshStandardMaterial({
        map: floorTexture('deck'),
        color: '#e9decc',
        roughness: 0.7,
        metalness: 0,
        envMapIntensity: 0.4,
      }),
      lamp: new THREE.MeshStandardMaterial({
        color: '#fff2da',
        emissive: '#ffd7a0',
        emissiveIntensity: 2.6,
        roughness: 0.5,
      }),
      water: new THREE.MeshPhysicalMaterial({
        color: '#4e646b',
        roughness: 0.07,
        metalness: 0.3,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
        envMapIntensity: 1.45,
      }),
      line: new THREE.MeshStandardMaterial({ color: '#d9d4c7', roughness: 0.8 }),
      sign: new THREE.MeshBasicMaterial({
        map: signTexture('MERIDIAN HOUSE', {
          sub: 'BENGALURU',
          width: 1024,
          height: 128,
          size: 62,
          spacing: 15,
        }),
        transparent: true,
        toneMapped: false,
        depthWrite: false,
      }),
    }),
    [],
  );

  useEffect(
    () => () => {
      Object.values(mats).forEach((m) => m.dispose());
    },
    [mats],
  );

  const geos = useMemo(() => buildSite(), []);

  useEffect(
    () => () => {
      Object.values(geos).forEach((g) => g?.dispose());
    },
    [geos],
  );

  const mesh = (key, material, cast = false, receive = true) =>
    geos[key] ? (
      <mesh
        key={key}
        geometry={geos[key]}
        material={material}
        castShadow={cast}
        receiveShadow={receive}
      />
    ) : null;

  return (
    <group position={[0, 0, 0]} name="site">
      {mesh('paving', mats.paving)}
      {mesh('granite', mats.granite)}
      {mesh('asphalt', mats.asphalt)}
      {mesh('grass', mats.grass)}
      {mesh('soil', mats.soil)}
      {mesh('hedge', mats.hedge, true)}
      {mesh('shrubA', mats.shrubA, true)}
      {mesh('shrubB', mats.shrubB, true)}
      {mesh('flower', mats.flower)}
      {mesh('trunk', mats.trunk, true)}
      {mesh('foliageA', mats.foliageA, true)}
      {mesh('foliageB', mats.foliageB, true)}
      {mesh('metal', mats.metal, true)}
      {mesh('bronze', mats.bronze, true)}
      {mesh('plain', mats.plain, true)}
      {mesh('timber', mats.timber, true)}
      {mesh('lamp', mats.lamp, false, false)}
      {mesh('water', mats.water, false, true)}
      {mesh('line', mats.line, false, true)}
      {geos.sign && (
        <mesh geometry={geos.sign} material={mats.sign} renderOrder={2} />
      )}
    </group>
  );
}
