/**
 * Catalog of Modly-generated GLB assets shipped with the site.
 *
 * Only assets that exist in public/models/assets AND were validated are listed
 * here - `hasAsset(id)` is the single source of truth the procedural furniture
 * kit checks before replacing a primitive with a real model, so anything that
 * is missing simply keeps its procedural fallback.
 *
 * Geometry normalisation (see lib/assets.js):
 *   fit    - bounding-box axis scaled to exactly 1 unit ('width' | 'height' | 'depth')
 *   anchor - 'bottom' (base sits on y = 0) | 'top' (hangs below y = 0) | 'center'
 *   yaw    - optional rotation (radians) applied before fitting so the front faces +Z
 *   size   - real-world metres of the `fit` axis (becomes the instance scale)
 *   material - default preset key from lib/assetMaterials.js
 *   doubleSided - render both faces (thin panels: doors, art, clock)
 */

export const ASSET_CATALOG = {
  /* --- seating -------------------------------------------------------- */
  'office-chair': {
    shipped: true,
    file: '/models/assets/office-chair.glb', fit: 'height', anchor: 'bottom', size: 0.98,
    material: 'fabricCharcoal', label: 'Office chair', category: 'furniture',
},
  'executive-chair': {
    shipped: true,
    file: '/models/assets/executive-chair.glb', fit: 'height', anchor: 'bottom', size: 1.08,
    material: 'leatherCognac', label: 'Executive chair', category: 'furniture',
},
  'visitor-chair': {
    shipped: true,
    file: '/models/assets/visitor-chair.glb', fit: 'height', anchor: 'bottom', size: 0.88,
    material: 'fabricSand', label: 'Visitor chair', category: 'furniture',
},
  'meeting-chair': {
    shipped: true,
    file: '/models/assets/meeting-chair.glb', fit: 'height', anchor: 'bottom', size: 0.92,
    material: 'fabricGrey', label: 'Meeting chair', category: 'furniture',
},
  'cafeteria-chair': {
    shipped: true,
    file: '/models/assets/cafeteria-chair.glb', fit: 'height', anchor: 'bottom', size: 0.86,
    material: 'fabricOrange', label: 'Cafeteria chair', category: 'furniture',
},
  'lounge-chair': {
    shipped: true,
    file: '/models/assets/lounge-chair.glb', fit: 'width', anchor: 'bottom', size: 0.82,
    material: 'leatherCognac', label: 'Lounge chair', category: 'furniture',
},
  'sofa-3seat': {
    shipped: true,
    file: '/models/assets/sofa-3seat.glb', fit: 'width', anchor: 'bottom', size: 2.1,
    material: 'fabricGrey', label: 'Three-seat sofa', category: 'furniture',
},
  'outdoor-bench': {
    shipped: true,
    file: '/models/assets/outdoor-bench.glb', fit: 'width', anchor: 'bottom', size: 1.85,
    material: 'woodOak', label: 'Outdoor bench', category: 'furniture',
},

  /* --- tables / storage / kitchen -------------------------------------- */
  'kitchen-counter': {
    shipped: true,
    file: '/models/assets/kitchen-counter.glb', fit: 'width', anchor: 'bottom', size: 1.8,
    material: 'woodOak', label: 'Kitchen counter', category: 'furniture',
},
  'refrigerator': {
    shipped: true,
    file: '/models/assets/refrigerator.glb', fit: 'height', anchor: 'bottom', size: 1.9,
    material: 'metalBrushed', label: 'Refrigerator', category: 'furniture',
},
  'storage-cabinet': {
    shipped: true,
    file: '/models/assets/storage-cabinet.glb', fit: 'height', anchor: 'bottom', size: 1.95,
    material: 'woodWalnut', label: 'Storage cabinet', category: 'furniture',
},
  'bookshelf': {
    shipped: true,
    file: '/models/assets/bookshelf.glb', fit: 'width', anchor: 'bottom', size: 2.0,
    material: 'woodWalnut', label: 'Bookshelf', category: 'furniture',
},

  /* --- equipment / lighting -------------------------------------------- */
  'monitor': {
    shipped: true,
    file: '/models/assets/monitor.glb', fit: 'width', anchor: 'bottom', size: 0.56,
    material: 'screenDark', label: 'Monitor', category: 'equipment',
},
  'laptop': {
    shipped: true,
    file: '/models/assets/laptop.glb', fit: 'width', anchor: 'bottom', size: 0.34,
    material: 'aluminium', label: 'Laptop', category: 'equipment',
},
  'coffee-machine': {
    shipped: true,
    file: '/models/assets/coffee-machine.glb', fit: 'width', anchor: 'bottom', size: 0.4,
    material: 'metalDark', label: 'Coffee machine', category: 'equipment',
},
  'water-dispenser': {
    shipped: true,
    file: '/models/assets/water-dispenser.glb', fit: 'height', anchor: 'bottom', size: 1.25,
    material: 'plasticWhite', label: 'Water dispenser', category: 'equipment',
},
  'whiteboard': {
    shipped: true,
    file: '/models/assets/whiteboard.glb', fit: 'height', anchor: 'bottom', size: 1.85,
    material: 'aluminium', label: 'Whiteboard', category: 'equipment',
},
  'ceiling-light': {
    shipped: true,
    file: '/models/assets/ceiling-light.glb', fit: 'width', anchor: 'top', size: 0.9,
    material: 'ceilingLightCool', label: 'Ceiling light', category: 'lighting',
},
  'pendant-light': {
    shipped: true,
    file: '/models/assets/pendant-light.glb', fit: 'height', anchor: 'top', size: 1.0,
    material: 'metalDark', label: 'Pendant light', category: 'lighting',
},
  'floor-lamp': {
    shipped: true,
    file: '/models/assets/floor-lamp.glb', fit: 'height', anchor: 'bottom', size: 1.65,
    material: 'fabricSand', label: 'Floor lamp', category: 'lighting',
},

  /* --- decor / plants --------------------------------------------------- */
  'indoor-plant-large': {
    shipped: true,
    file: '/models/assets/indoor-plant-large.glb', fit: 'height', anchor: 'bottom', size: 1.6,
    material: 'plantFoliage', label: 'Indoor plant (large)', category: 'decor',
},
  'indoor-plant-small': {
    shipped: true,
    file: '/models/assets/indoor-plant-small.glb', fit: 'height', anchor: 'bottom', size: 0.52,
    material: 'plantSmall', label: 'Indoor plant (small)', category: 'decor',
},
  'planter-box': {
    shipped: true,
    file: '/models/assets/planter-box.glb', fit: 'width', anchor: 'bottom', size: 1.5,
    material: 'planterGrey', label: 'Planter box', category: 'decor',
},
  'wall-art': {
    shipped: true,
    file: '/models/assets/wall-art.glb', fit: 'width', anchor: 'center', size: 1.0,
    material: 'wallArtCanvas', label: 'Wall art', category: 'decor', doubleSided: true,
},
  'wall-clock': {
    shipped: true,
    file: '/models/assets/wall-clock.glb', fit: 'width', anchor: 'center', size: 0.42,
    material: 'wallClock', label: 'Wall clock', category: 'decor', doubleSided: true,
},
  'wall-dustbin': {
    shipped: true,
    file: '/models/assets/wall-dustbin.glb', fit: 'height', anchor: 'bottom', size: 0.62,
    material: 'metalBrushed', label: 'Bin', category: 'decor',
},

  /* --- architecture ----------------------------------------------------- */
  'elevator-door': {
    shipped: true,
    file: '/models/assets/elevator-door.glb', fit: 'height', anchor: 'bottom', size: 2.15,
    material: 'metalBrushed', label: 'Elevator doors', category: 'architecture', doubleSided: true,
},
  'interior-door': {
    shipped: true,
    file: '/models/assets/interior-door.glb', fit: 'height', anchor: 'bottom', size: 2.2,
    material: 'woodWalnut', label: 'Interior door', category: 'architecture', doubleSided: true,
},
  'column': {
    shipped: true,
    file: '/models/assets/column.glb', fit: 'height', anchor: 'bottom', size: 2.9,
    material: 'stoneConcrete', label: 'Structural column', category: 'architecture',
},
  'staircase': {
    shipped: true,
    file: '/models/assets/staircase.glb', fit: 'height', anchor: 'bottom', size: 3.3,
    material: 'woodOak', label: 'Staircase', category: 'architecture',
},

  /* --- 2026-12 batch: final 10 assets ----------------------------------- */
  'conference-table': {
    shipped: true,
    file: '/models/assets/conference-table.glb', fit: 'width', anchor: 'bottom', size: 1.9,
    material: 'woodOak', label: 'Conference table', category: 'furniture',
},
  'dining-table': {
    shipped: true,
    file: '/models/assets/dining-table.glb', fit: 'width', anchor: 'bottom', size: 1.6,
    material: 'woodOak', label: 'Dining table', category: 'furniture',
},
  'office-desk': {
    shipped: true,
    file: '/models/assets/office-desk.glb', fit: 'width', anchor: 'bottom', size: 1.4,
    material: 'woodOak', label: 'Office desk', category: 'furniture',
},
  'reception-desk': {
    shipped: true,
    file: '/models/assets/reception-desk.glb', fit: 'width', anchor: 'bottom', size: 2.6,
    material: 'woodWalnut', label: 'Reception desk', category: 'furniture',
},
  'workstation-2p': {
    shipped: true,
    file: '/models/assets/workstation-2p.glb', fit: 'width', anchor: 'bottom', size: 2.0,
    material: 'woodOak', label: 'Two-person workstation', category: 'furniture',
},
  'desktop-pc': {
    shipped: true,
    file: '/models/assets/desktop-pc.glb', fit: 'height', anchor: 'bottom', size: 0.42,
    material: 'metalDark', label: 'Desktop PC', category: 'equipment',
},
  'water-bottle-station': {
    shipped: true,
    file: '/models/assets/water-bottle-station.glb', fit: 'height', anchor: 'bottom', size: 1.05,
    material: 'plasticWhite', label: 'Water bottle station', category: 'equipment',
},
  'glass-partition': {
    shipped: true,
    file: '/models/assets/glass-partition.glb', fit: 'height', anchor: 'bottom', size: 1.9,
    material: 'glassClear', label: 'Glass partition', category: 'decor', doubleSided: true,
},
  'window-panel': {
    shipped: true,
    file: '/models/assets/window-panel.glb', fit: 'height', anchor: 'bottom', size: 2.2,
    material: 'glassClear', label: 'Window panel', category: 'decor', doubleSided: true,
},
  'landscape-tree': {
    shipped: true,
    file: '/models/assets/landscape-tree.glb', fit: 'height', anchor: 'bottom', size: 2.0,
    material: 'plantFoliage', label: 'Landscape tree', category: 'decor',
},
};

export function hasAsset(id) {
  return ASSET_CATALOG[id]?.shipped === true;
}

/** Short human label for an asset id (falls back to a prettified id). */
export function assetLabel(id) {
  return ASSET_CATALOG[id]?.label || id.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}
