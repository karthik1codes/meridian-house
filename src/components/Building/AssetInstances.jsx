import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ASSET_CATALOG } from '../../config/assetCatalog';
import { loadAsset } from '../../lib/assets';
import { createAssetMaterial } from '../../lib/assetMaterials';

/** Camera distance (m) beyond which small equipment stops being drawn. */
const LOD_FAR = 40;
/** Categories that are only meaningful up close. */
const LOD_HIDE_FAR = new Set(['equipment']);
/** Categories that cast shadows; small decor and light fixtures do not. */
const SHADOW_CASTERS = new Set(['furniture', 'architecture']);

/**
 * Renders the Modly GLB placements of one floor.
 *
 * - Lazy: nothing is fetched until `enabled` becomes true (the floor has been
 *   scrolled to / focused at least once).
 * - Batched: all placements that share asset + material preset become one
 *   THREE.InstancedMesh, so a floor with 40 chairs is a single draw call.
 * - Interactive-safe: raycasting is disabled on the instances so room hover /
 *   click picking on RoomFloor underneath keeps working unchanged.
 * - Visibility-safe: the whole batch group lives inside its floor's subtree, so
 *   isolating another floor hides every instance of this floor completely
 *   (no opacity fading). Materials stay at their authored opacity.
 * - Cut-safe: when the floor's plan cut is active, every batch material is
 *   given the floor's clipping plane (including batches loaded later).
 */
export default function AssetInstances({
  placements,
  enabled = false,
  registry,
  floorId,
  cutRef,
  cutOn = false,
}) {
  const [everEnabled, setEverEnabled] = useState(false);
  const armed = enabled || everEnabled;
  if (enabled && !everEnabled) setEverEnabled(true);
  const [geometries, setGeometries] = useState({});

  const groups = useMemo(() => {
    const map = new Map();
    for (const p of placements || []) {
      const meta = ASSET_CATALOG[p.asset];
      if (!meta) continue;
      const preset = p.material || meta.material;
      const key = `${p.asset}|${preset}`;
      let g = map.get(key);
      if (!g) {
        g = { key, asset: p.asset, preset, meta, items: [] };
        map.set(key, g);
      }
      g.items.push(p);
    }
    return [...map.values()];
  }, [placements]);

  const assetIds = useMemo(() => [...new Set(groups.map((g) => g.asset))], [groups]);

  useEffect(() => {
    if (!armed || !assetIds.length) return undefined;
    let cancelled = false;
    for (const id of assetIds) {
      if (geometries[id]) continue;
      loadAsset(id).then((entry) => {
        if (cancelled || entry.status !== 'ready') return;
        setGeometries((prev) => (prev[id] ? prev : { ...prev, [id]: entry.geometry }));
      });
    }
    return () => {
      cancelled = true;
    };
    // `geometries` is read as "already requested" cache only; new ids drive loads
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [armed, assetIds]);

  // Fresh materials per floor for every resolved batch.
  const batches = useMemo(() => {
    const list = [];
    const cut = cutRef?.current;
    for (const g of groups) {
      const geometry = geometries[g.asset];
      if (!geometry) continue;
      const material = createAssetMaterial(g.preset, {
        side: g.meta.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
      });
      // Batches that resolve while the plan cut is on must be clipped as well.
      if (cut?.active) material.clippingPlanes = [cut.plane];
      list.push({ ...g, geometry, material });
    }
    return list;
  }, [groups, geometries, cutRef]);

  // Register with the floor material registry (blueprint tinting reads the
  // base values) and dispose the batch materials when rebuilt / unmounted.
  useLayoutEffect(() => {
    const reg = registry?.current;
    for (const b of batches) {
      const m = b.material;
      m.userData.baseOpacity = m.opacity;
      m.userData.baseTransparent = m.transparent;
      m.userData.baseDepthWrite = m.depthWrite;
      m.userData.baseColor = m.color?.clone();
      m.userData.baseEmissive = m.emissive?.clone();
      m.userData.baseEmissiveIntensity = m.emissiveIntensity ?? 0;
      m.userData.baseRoughness = m.roughness;
      m.userData.assetId = b.asset;
      if (reg && !reg.includes(m)) reg.push(m);
    }
    const owned = batches.map((b) => b.material);
    return () => {
      for (const m of owned) {
        if (reg) {
          const i = reg.indexOf(m);
          if (i >= 0) reg.splice(i, 1);
        }
        m.dispose();
      }
    };
  }, [batches, registry]);

  // Toggle the plan-cut clipping plane on already-resolved batches.
  useEffect(() => {
    const plane = cutRef?.current?.plane;
    for (const b of batches) {
      const m = b.material;
      const on = cutOn && !!plane;
      const has = !!(m.clippingPlanes && m.clippingPlanes.length);
      if (on === has) continue;
      m.clippingPlanes = on ? [plane] : null;
      m.needsUpdate = true;
    }
  }, [cutOn, batches, cutRef]);

  // Distance-based LOD for small equipment. Runs a few times per second.
  const groupRef = useRef();
  const lodTick = useRef(0);
  const lodPos = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera }) => {
    lodTick.current = (lodTick.current + 1) % 12;
    if (lodTick.current) return;
    const group = groupRef.current;
    if (!group) return;
    group.getWorldPosition(lodPos);
    const far = camera.position.distanceTo(lodPos) > LOD_FAR;
    for (const child of group.children) {
      const hide = far && LOD_HIDE_FAR.has(child.userData.category);
      if (child.visible === hide) child.visible = !hide;
    }
  });

  if (!batches.length) return null;

  return (
    <group ref={groupRef} name={`floor-${floorId}-assets`}>
      {batches.map((b) => (
        <AssetBatch key={b.key} batch={b} />
      ))}
    </group>
  );
}

function AssetBatch({ batch }) {
  const ref = useRef();
  const { items, geometry, material, meta, asset } = batch;
  const count = items.length;

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const v = new THREE.Vector3();
    const s = new THREE.Vector3();
    items.forEach((it, i) => {
      q.setFromEuler(e.set(0, it.rot || 0, 0));
      v.set(it.x, it.y ?? 0, it.z);
      s.set(it.size * (it.sx ?? 1), it.size * (it.sy ?? 1), it.size * (it.sz ?? 1));
      m.compose(v, q, s);
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    // Re-run whenever the batch is rebuilt: a new material / geometry re-creates
    // the underlying InstancedMesh via its args, which resets instance matrices.
  }, [batch, items]);

  const solid = meta.category !== 'lighting';
  const casts = SHADOW_CASTERS.has(meta.category);
  return (
    <instancedMesh
      ref={ref}
      name={`assets-${asset}`}
      args={[geometry, material, count]}
      userData={{ category: meta.category }}
      castShadow={casts}
      receiveShadow={solid}
      frustumCulled={false}
      raycast={() => null}
    />
  );
}
