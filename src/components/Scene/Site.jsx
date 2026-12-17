import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { merge } from '../../lib/geometry';
import { floorTexture } from '../../lib/textures';

/**
 * Site & landscape around Meridian House: entrance plaza, pedestrian paths,
 * lawns, clipped hedges, trees, parking bays, lamp posts, benches, a boundary
 * wall and a signage totem. Everything is merged per material so the whole
 * site costs a handful of draw calls.
 *
 * Coordinates match the building: x -15..15, z -10..10, entrance on +z.
 * The site extends roughly 34 m x 30 m around the footprint.
 */
const box = (w, h, d, x, y, z, ry = 0) => {
  const g = new THREE.BoxGeometry(w, h, d);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return g;
};

function treeGeometries(x, z, s = 1) {
  const trunk = new THREE.CylinderGeometry(0.09 * s, 0.13 * s, 1.6 * s, 6);
  trunk.translate(x, 0.8 * s, z);
  const blobs = [];
  const crowns = [
    [0, 2.0, 0, 1.0],
    [0.42, 1.7, 0.25, 0.72],
    [-0.38, 1.78, -0.22, 0.66],
    [0.1, 2.5, -0.1, 0.7],
  ];
  for (const [dx, dy, dz, r] of crowns) {
    const g = new THREE.IcosahedronGeometry(r * s, 1);
    g.scale(1, 0.85, 1);
    g.translate(x + dx * s, dy * s, z + dz * s);
    blobs.push(g);
  }
  return { trunk, foliage: blobs };
}

export default function Site() {
  const mats = useMemo(() => {
    // floorTexture() caches one texture per finish shared by the rooms, so the
    // site takes a clone and disposes only that clone (repeat is per-texture).
    const stone = floorTexture('stone').clone();
    stone.needsUpdate = true;
    stone.repeat.set(18, 16);
    return {
      paving: new THREE.MeshStandardMaterial({ map: stone, color: '#cdc7bb', roughness: 0.92 }),
      lawn: new THREE.MeshStandardMaterial({ color: '#5d6f45', roughness: 1 }),
      hedge: new THREE.MeshStandardMaterial({ color: '#4c5f3a', roughness: 0.95 }),
      foliage: new THREE.MeshStandardMaterial({ color: '#55683f', roughness: 0.95, flatShading: true }),
      trunk: new THREE.MeshStandardMaterial({ color: '#5a4632', roughness: 0.9 }),
      metal: new THREE.MeshStandardMaterial({ color: '#2f3336', roughness: 0.42, metalness: 0.7 }),
      concrete: new THREE.MeshStandardMaterial({ color: '#c9c3b7', roughness: 0.88 }),
      lamp: new THREE.MeshStandardMaterial({
        color: '#fff0d6', emissive: '#ffd9a0', emissiveIntensity: 1.6, roughness: 0.4,
      }),
      water: new THREE.MeshStandardMaterial({ color: '#3f555e', roughness: 0.15, metalness: 0.4 }),
    };
  }, []);

  useEffect(
    () => () => {
      Object.values(mats).forEach((m) => {
        m.map?.dispose();
        m.dispose();
      });
    },
    [mats],
  );

  const geos = useMemo(() => {
    const paving = [];
    const lawn = [];
    const hedge = [];
    const trunk = [];
    const foliage = [];
    const metal = [];
    const concrete = [];
    const lamp = [];

    // ---- paving: entrance plaza, lobby walkway, service apron, staff parking ----
    paving.push(box(18, 0.06, 12, 0, 0.03, 16)); // entrance plaza (+z), x -9..9
    paving.push(box(4.2, 0.06, 6.4, 0, 0.035, 6.8)); // walkway into the lobby
    paving.push(box(4.0, 0.06, 8.0, -17, 0.03, 0)); // west side path
    paving.push(box(4.0, 0.06, 8.0, 17, 0.03, 0)); // east side path
    paving.push(box(9.0, 0.06, 4.6, 0, 0.03, -12.6)); // rear service apron
    paving.push(box(16, 0.06, 8, 2, 0.03, -19)); // staff parking (rear)

    // ---- lawns (kept clear of every paved surface) ----
    lawn.push(box(5, 0.04, 12, -12, 0.02, 16)); // front-west
    lawn.push(box(5, 0.04, 12, 12, 0.02, 16)); // front-east
    lawn.push(box(10.5, 0.04, 4, -9.75, 0.02, -12.6)); // rear-west
    lawn.push(box(10.5, 0.04, 4, 9.75, 0.02, -12.6)); // rear-east

    // ---- parking bays (staff parking, rear) ----
    for (let i = 0; i < 5; i++) {
      const x = -4.4 + i * 2.7;
      metal.push(box(0.05, 0.02, 4.6, x, 0.065, -19));
    }
    metal.push(box(13.5, 0.02, 0.05, 2, 0.065, -16.7));

    // ---- hedges: plaza edges and building base ----
    hedge.push(box(5.6, 0.55, 0.9, -11.6, 0.28, 22.1));
    hedge.push(box(5.6, 0.55, 0.9, 11.6, 0.28, 22.1));
    hedge.push(box(0.9, 0.55, 11.4, -14.8, 0.28, 16));
    hedge.push(box(0.9, 0.55, 11.4, 14.8, 0.28, 16));
    hedge.push(box(6.4, 0.5, 0.8, -12.2, 0.25, -10.4));
    hedge.push(box(6.4, 0.5, 0.8, 12.2, 0.25, -10.4));

    // ---- trees (on lawns and planting strips only) ----
    const trees = [
      [-12.4, 12.6, 1.05], [-10.8, 17.0, 0.9], [-13.0, 19.8, 0.85],
      [12.4, 12.6, 1.0], [10.8, 17.2, 0.92], [13.0, 19.8, 0.8],
      [-12.4, -12.0, 1.1], [-10.2, -13.6, 0.85],
      [12.4, -12.0, 1.05], [10.2, -13.6, 0.8],
      [-17.0, 5.4, 0.9], [17.0, 5.4, 0.9],
    ];
    for (const [x, z, s] of trees) {
      const t = treeGeometries(x, z, s);
      trunk.push(t.trunk);
      foliage.push(...t.foliage);
    }

    // ---- lamp posts along the plaza ----
    for (const x of [-7.5, 7.5]) {
      for (const z of [13.0, 18.2]) {
        metal.push(box(0.08, 3.2, 0.08, x, 1.6, z));
        metal.push(box(0.5, 0.05, 0.05, x, 3.15, z));
        lamp.push(box(0.34, 0.12, 0.34, x, 3.05, z));
      }
    }

    // ---- benches facing the entrance ----
    for (const x of [-4.6, 4.6]) {
      for (const [w, d, y] of [[2.0, 0.16, 0.44], [2.0, 0.5, 0.22]]) {
        concrete.push(box(w, 0.08, d, x, y, 13.6));
      }
      for (const sx of [-0.8, 0.8]) concrete.push(box(0.12, 0.42, 0.5, x + sx, 0.21, 13.6));
    }

    // ---- planting beds flanking the entrance ----
    for (const x of [-7.6, 7.6]) {
      concrete.push(box(3.4, 0.42, 1.4, x, 0.21, 11.2));
      hedge.push(box(3.1, 0.35, 1.1, x, 0.6, 11.2));
    }

    // ---- boundary wall with piers and a gate opening ----
    const wallY = 0.45;
    concrete.push(box(6.0, 0.9, 0.28, -16.8, wallY, 21.0));
    concrete.push(box(6.0, 0.9, 0.28, 16.8, wallY, 21.0));
    concrete.push(box(0.28, 0.9, 7.0, -19.7, wallY, 17.5));
    concrete.push(box(0.28, 0.9, 7.0, 19.7, wallY, 17.5));
    for (const x of [-19.7, -13.9, 13.9, 19.7]) {
      concrete.push(box(0.42, 1.15, 0.42, x, 0.57, 21.0));
    }
    concrete.push(box(0.42, 1.15, 0.42, -19.7, 0.57, 14.0));
    concrete.push(box(0.42, 1.15, 0.42, 19.7, 0.57, 14.0));

    // ---- signage totem ----
    concrete.push(box(1.5, 1.9, 0.35, -10.6, 0.95, 22.4));
    metal.push(box(1.2, 0.5, 0.06, -10.6, 1.45, 22.62));
    metal.push(box(1.0, 0.03, 0.02, -10.6, 1.45, 22.66));

    // ---- entrance water feature ----
    concrete.push(box(6.2, 0.26, 1.6, 0, 0.13, 12.2));
    const water = box(5.9, 0.08, 1.3, 0, 0.24, 12.2);
    const fountain = box(0.3, 0.5, 0.3, 0, 0.45, 12.2);

    return {
      paving: merge(paving),
      lawn: merge(lawn),
      hedge: merge(hedge),
      trunk: merge(trunk),
      foliage: merge(foliage),
      metal: merge(metal),
      concrete: merge(concrete),
      lamp: merge(lamp),
      water: merge([water, fountain]),
    };
  }, []);

  useEffect(
    () => () => {
      Object.values(geos).forEach((g) => g?.dispose());
    },
    [geos],
  );

  return (
    <group position={[0, 0, 0]}>
      <mesh geometry={geos.paving} material={mats.paving} receiveShadow />
      <mesh geometry={geos.lawn} material={mats.lawn} receiveShadow />
      <mesh geometry={geos.hedge} material={mats.hedge} castShadow receiveShadow />
      <mesh geometry={geos.trunk} material={mats.trunk} castShadow />
      <mesh geometry={geos.foliage} material={mats.foliage} castShadow />
      <mesh geometry={geos.metal} material={mats.metal} castShadow />
      <mesh geometry={geos.concrete} material={mats.concrete} castShadow receiveShadow />
      <mesh geometry={geos.lamp} material={mats.lamp} />
      <mesh geometry={geos.water} material={mats.water} />
    </group>
  );
}
