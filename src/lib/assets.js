import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ASSET_CATALOG } from '../config/assetCatalog';

/**
 * Cached GLB loader + geometry normaliser for the Modly assets.
 *
 * Raw Modly meshes are generated in arbitrary units with the origin at the
 * bounding-box centre and the front facing +Z.  For each asset we bake:
 *   - optional yaw offset (catalog `yaw`) so the front faces +Z,
 *   - uniform scale so the `fit` axis ('width' | 'height' | 'depth') becomes
 *     exactly 1 unit,
 *   - XY-centre at x = z = 0 and the anchor at y = 0 ('bottom') or y = 0 with
 *     the mesh hanging below ('top', for ceiling fixtures).
 * Placements then only supply the real-world size in metres (`fit`) which is
 * used as the uniform instance scale.
 *
 * Geometries are cached for the whole session (shared across floors);
 * materials are created per floor in AssetInstances so the per-storey fade
 * registry can fade each floor independently.
 */

const AXIS = { width: 'x', height: 'y', depth: 'z' };

const geometryCache = new Map(); // id -> { status, promise, geometry, error }
let loader = null;

function getLoader() {
  if (!loader) loader = new GLTFLoader();
  return loader;
}

function extractGeometry(scene) {
  const parts = [];
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const g = o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    g.morphAttributes = {};
    parts.push(g);
  });
  if (!parts.length) return null;
  if (parts.length === 1) return parts[0];
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged || parts[0];
}

export function normalizeAssetGeometry(source, meta) {
  const g = source;
  g.morphAttributes = {};
  if (meta.yaw) g.rotateY(meta.yaw);
  g.computeBoundingBox();
  const box = g.boundingBox;
  const size = box.getSize(new THREE.Vector3());
  const axis = AXIS[meta.fit || 'height'] || 'y';
  const fitDim = Math.max(size[axis], 1e-6);
  const s = 1 / fitDim;
  g.scale(s, s, s);
  g.computeBoundingBox();
  const b = g.boundingBox;
  const cx = (b.min.x + b.max.x) / 2;
  const cz = (b.min.z + b.max.z) / 2;
  let ty;
  if (meta.anchor === 'top') ty = -b.max.y;
  else if (meta.anchor === 'center') ty = -(b.min.y + b.max.y) / 2;
  else ty = -b.min.y;
  g.translate(-cx, ty, -cz);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

export function loadAsset(id) {
  const meta = ASSET_CATALOG[id];
  if (!meta) return Promise.resolve({ status: 'missing' });
  const cached = geometryCache.get(id);
  if (cached) return cached.promise;
  const entry = { status: 'loading', promise: null, geometry: null, error: null };
  entry.promise = new Promise((resolve) => {
    getLoader().load(
      meta.file,
      (gltf) => {
        try {
          const source = extractGeometry(gltf.scene);
          if (!source) throw new Error('GLB contains no mesh');
          entry.geometry = normalizeAssetGeometry(source, meta);
          source.dispose();
          entry.status = 'ready';
        } catch (err) {
          entry.status = 'error';
          entry.error = err;
          console.warn(`[assets] failed to prepare ${id}:`, err);
        }
        resolve(entry);
      },
      undefined,
      (err) => {
        entry.status = 'error';
        entry.error = err;
        console.warn(`[assets] failed to load ${id} (${meta.file}):`, err);
        resolve(entry);
      },
    );
  });
  geometryCache.set(id, entry);
  return entry.promise;
}

/** Test hook: flush cached geometries (not used in normal app flow). */
export function clearAssetCache() {
  for (const entry of geometryCache.values()) entry.geometry?.dispose();
  geometryCache.clear();
}
