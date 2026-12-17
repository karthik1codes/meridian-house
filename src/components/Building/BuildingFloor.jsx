import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { BUILDING, totalRoomArea } from '../../config/buildingConfig';
import { EXPLODE_SPREAD } from '../../config/experienceConfig';
import { scrollState, useExperience } from '../../store/useExperience';
import { damp } from '../../lib/math';
import { buildRoomWalls, buildFacade, merge, boxAt } from '../../lib/geometry';
import { buildFurniture } from '../../lib/furniture';
import FloorSlab from './FloorSlab';
import Walls from './Walls';
import Facade from './Facade';
import Core from './Core';
import Furniture from './Furniture';
import AssetInstances from './AssetInstances';
import RoomFloor from './RoomFloor';
import { scrollToFloor } from '../../lib/scrollTo';

/** Height of the horizontal plan cut above the finished floor (metres). */
export const SECTION_CUT_HEIGHT = 1.35;

const useLocalLayerRefs = () => ({
  slab: useRef(),
  walls: useRef(),
  furniture: useRef(),
  lights: useRef(),
  ceiling: useRef(),
  utilities: useRef(),
});

export default function BuildingFloor({
  floor,
  layerRefs,
  registryRef,
  openRoof = false,
  children,
  warm = false,
  stackLayers = false,
}) {
  const rootRef = useRef();
  const ceilingMatRef = useRef(null);
  const pointRef = useRef();
  const registry = useRef([]);
  // presence gates hard visibility during a short window (no opacity ghosts);
  // settle eases an isolated floor down to its true elevation.
  const presence = useRef(1);
  const settle = useRef(0);
  const localLayers = useLocalLayerRefs();
  const layers = layerRefs ?? localLayers;

  const activeFloor = useExperience((s) => s.activeFloor);
  const activeSection = useExperience((s) => s.activeSection);
  const sectionCut = useExperience((s) => s.sectionCut);
  const explodeLabels = useExperience((s) => s.activeSection === 1);
  const interactive = activeFloor === floor.id;

  const walls = useMemo(() => buildRoomWalls(floor.rooms), [floor]);
  const facade = useMemo(
    () => buildFacade(floor.id, { entrance: floor.id === 0 }),
    [floor.id],
  );
  const { prims, placements } = useMemo(() => buildFurniture(floor.rooms, floor.id), [floor]);
  const assetPlacements = useMemo(() => placements.filter((p) => p.layer !== 'light'), [placements]);
  const lightPlacements = useMemo(() => placements.filter((p) => p.layer === 'light'), [placements]);
  // Lazy-load GLBs once the visitor scrolls into the building sections.
  const assetsEnabled = activeSection >= 1 || activeFloor !== null;
  const services = useMemo(
    () =>
      merge([
        boxAt([28, 0.26, 0.32], [0, 3.14, -4.2]),
        boxAt([28, 0.2, 0.26], [0, 3.03, 4.2]),
        boxAt([0.26, 0.22, 18], [9.2, 3.05, 0]),
        boxAt([0.32, 0.26, 18], [-9.2, 3.16, 0]),
      ]),
    [],
  );

  const serviceMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#9b9ea1', roughness: 0.4, metalness: 0.7 }),
    [],
  );
  useEffect(() => () => serviceMat.dispose(), [serviceMat]);

  // ---- Section cut (plan cut) --------------------------------------------
  // One local clipping plane in world space: everything above the cut line of
  // the isolated floor is clipped away, leaving a classic architectural plan
  // cut through walls, glazing, columns and tall furniture.
  const cutPlane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), []);
  const cutRef = useRef({ active: false, plane: cutPlane });
  const cutOn = sectionCut && activeFloor === floor.id && !stackLayers;

  useEffect(() => {
    cutRef.current.active = cutOn;
    cutPlane.constant = floor.id * BUILDING.floorHeight + BUILDING.slab + SECTION_CUT_HEIGHT;
    const root = rootRef.current;
    if (!root) return;
    root.traverse((o) => {
      if (!o.isMesh || o.userData.pick) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!m || m.userData.noClip) continue;
        const want = cutOn ? [cutPlane] : null;
        const has = m.clippingPlanes && m.clippingPlanes.length > 0;
        if (has === cutOn) continue;
        m.clippingPlanes = want;
        m.needsUpdate = true;
      }
    });
  }, [cutOn, cutPlane, floor.id]);

  // ---- Material registry (blueprint tinting reads base values) -----------
  useLayoutEffect(() => {
    const list = [];
    rootRef.current?.traverse((o) => {
      if (!o.material || o.userData.pick) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (list.includes(m) || m === cutPlane) continue;
        m.userData.baseOpacity = m.opacity;
        m.userData.baseTransparent = m.transparent;
        m.userData.baseDepthWrite = m.depthWrite;
        m.userData.baseColor = m.color?.clone();
        m.userData.baseEmissive = m.emissive?.clone();
        m.userData.baseEmissiveIntensity = m.emissiveIntensity ?? 0;
        m.userData.baseRoughness = m.roughness;
        list.push(m);
      }
    });
    registry.current = list;
    if (registryRef) registryRef.current = list;
  }, [registryRef, cutPlane]);

  useFrame((_, dt) => {
    const clampedDt = Math.min(dt, 0.1);
    const isoFloor = scrollState.isolatedFloor;
    const isIsolated = isoFloor === floor.id;
    const hiddenByIsolation = isoFloor !== null && !isIsolated;

    // TRUE FLOOR VISIBILITY: every storey that is not the isolated one has its
    // whole subtree switched off (`visible = false`), so none of its geometry,
    // slabs, ceilings, furniture, lights or glazing is drawn or casts shadows.
    presence.current = damp(presence.current, hiddenByIsolation ? 0 : 1, 20, clampedDt);
    const root = rootRef.current;
    if (root) {
      const visible = presence.current > 0.04;
      if (root.visible !== visible) root.visible = visible;
      // Exploded spacing only applies outside isolation. An isolated floor
      // eases down to its true architectural elevation (floor.id * storey height).
      settle.current = damp(settle.current, isIsolated ? 1 : 0, 7, clampedDt);
      const spread =
        scrollState.explode * floor.id * EXPLODE_SPREAD * (isIsolated ? 1 - settle.current : 1);
      root.position.y = floor.id * BUILDING.floorHeight + spread;
    }

    // Ceiling-mounted layers (luminaires, cable trays) are only meaningful when
    // a ceiling is shown: hidden while the plate is open (isolated / exploded),
    // unless the third-floor layer stack is driving its own layer visibility.
    if (!stackLayers) {
      const overheadVisible = isoFloor === null && scrollState.explode < 0.25;
      if (layers.lights?.current && layers.lights.current.visible !== overheadVisible) {
        layers.lights.current.visible = overheadVisible;
      }
      if (layers.utilities?.current && layers.utilities.current.visible !== overheadVisible) {
        layers.utilities.current.visible = overheadVisible;
      }
    }

    // Ceiling plate: hidden for open plates, opaque for the third-floor stack.
    const ceil = ceilingMatRef.current;
    if (ceil) {
      if (stackLayers) {
        ceil.visible = true;
        ceil.opacity = 1;
        ceil.transparent = false;
        ceil.depthWrite = true;
      } else {
        ceil.opacity = 0;
        ceil.visible = false;
      }
    }

    // Warm interior light only for the isolated floor.
    if (pointRef.current) {
      const want = isIsolated ? 16 * presence.current : 0;
      pointRef.current.intensity = damp(pointRef.current.intensity, want, 4, clampedDt);
    }
  });

  // Clicking a storey in the full-building or exploded views isolates it.
  const pickable = activeFloor === null && (activeSection === 0 || activeSection === 1 || activeSection === 7);
  const area = useMemo(() => totalRoomArea(floor), [floor]);

  return (
    <group ref={rootRef} name={`floor-${floor.id}`}>
      <group ref={layers.slab} name="slab">
        <FloorSlab ceilingGroupRef={layers.ceiling} ceilingMaterialRef={ceilingMatRef} openRoof={openRoof} />
        {floor.rooms.map((room) => (
          <RoomFloor key={room.id} room={room} floorId={floor.id} interactive={interactive} />
        ))}
      </group>

      <group ref={layers.walls} name="walls">
        <Walls walls={walls} />
        <Facade facade={facade} />
        <Core />
      </group>

      <Furniture
        prims={prims}
        layerRefs={layers}
        furnitureChildren={
          <AssetInstances
            placements={assetPlacements}
            enabled={assetsEnabled}
            registry={registry}
            floorId={floor.id}
            cutRef={cutRef}
            cutOn={cutOn}
          />
        }
        lightsChildren={
          <AssetInstances
            placements={lightPlacements}
            enabled={assetsEnabled}
            registry={registry}
            floorId={floor.id}
            cutRef={cutRef}
            cutOn={cutOn}
          />
        }
      />

      <group ref={layers.utilities} name="utilities">
        {services && <mesh geometry={services} material={serviceMat} />}
      </group>

      <pointLight
        ref={pointRef}
        position={[0, 2.6, 0]}
        color={warm ? '#ffd6a8' : '#ffe9cc'}
        intensity={0}
        distance={30}
        decay={2}
      />

      {explodeLabels && (
        <Html position={[-18.6, 2.1, 10.4]} className="explode-label" zIndexRange={[18, 0]}>
          <button type="button" onClick={() => scrollToFloor(floor.id)}>
            <span className="explode-label__code">{floor.code}</span>
            <span className="explode-label__text">
              <b>{floor.name}</b>
              <i>
                {floor.title} · {floor.rooms.length} spaces · {area.toFixed(0)} m²
              </i>
            </span>
          </button>
        </Html>
      )}

      {pickable && (
        <mesh
          position={[0, BUILDING.floorHeight / 2, 0]}
          userData={{ pick: true }}
          onClick={(e) => {
            e.stopPropagation();
            // Ignore the pointer-up that ends an orbit / pan drag.
            if (e.delta > 4) return;
            scrollToFloor(floor.id);
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto';
          }}
        >
          <boxGeometry args={[BUILDING.width + 0.3, BUILDING.floorHeight, BUILDING.depth + 0.3]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      )}

      {children}
    </group>
  );
}
