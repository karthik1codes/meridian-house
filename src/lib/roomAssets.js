import { FLOORS } from '../config/buildingConfig';
import { ASSET_CATALOG, assetLabel, hasAsset } from '../config/assetCatalog';
import { buildFurniture } from './furniture';

/**
 * Which shipped Modly GLB assets furnished each room.
 *
 * The list is derived from the exact same `buildFurniture` output the 3D scene
 * renders, so it can never drift from what is visible in the room. It is only
 * computed once per floor (on first hover / inspect) and cached.
 */
const cache = new Map();

function indexFloor(floorId) {
  const index = new Map();
  const floor = FLOORS.find((f) => f.id === floorId);
  if (floor) {
    const { placements } = buildFurniture(floor.rooms, floor.id);
    for (const p of placements) {
      if (!p.roomId || !hasAsset(p.asset)) continue;
      let room = index.get(p.roomId);
      if (!room) {
        room = new Map();
        index.set(p.roomId, room);
      }
      room.set(p.asset, (room.get(p.asset) || 0) + 1);
    }
  }
  cache.set(floorId, index);
  return index;
}

const CATEGORY_ORDER = ['furniture', 'lighting', 'decor', 'architecture'];

/** Sorted [{ id, label, category, count }] of GLB assets placed in a room. */
export function roomAssets(floorId, roomId) {
  const index = cache.get(floorId) ?? indexFloor(floorId);
  const room = index.get(roomId);
  if (!room) return [];
  return [...room.entries()]
    .map(([id, count]) => ({
      id,
      label: assetLabel(id),
      category: ASSET_CATALOG[id]?.category ?? 'furniture',
      count,
    }))
    .sort(
      (a, b) =>
        CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category) ||
        a.label.localeCompare(b.label),
    );
}
