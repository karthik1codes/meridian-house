import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BUILDING } from '../../config/buildingConfig';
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
}) {
  const rootRef = useRef();
  const ceilingMatRef = useRef(null);
  const pointRef = useRef();
  const registry = useRef([]);
  const fade = useRef(1);
  const applied = useRef(-1);
  const cutApplied = useRef(-1);
  const localLayers = useLocalLayerRefs();
  const layers = layerRefs ?? localLayers;

  const activeFloor = useExperience((s) => s.activeFloor);
  const activeSection = useExperience((s) => s.activeSection);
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

  useLayoutEffect(() => {
    const list = [];
    rootRef.current?.traverse((o) => {
      if (!o.material) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (list.includes(m)) continue;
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
  }, [registryRef]);

  useFrame((_, dt) => {
    const focus = scrollState.focusAmount;
    const isFocus = scrollState.focusFloor === floor.id;
    const clampedDt = Math.min(dt, 0.1);

    // Floor position in the exploded stack
    if (rootRef.current) {
      rootRef.current.position.y =
        floor.id * BUILDING.floorHeight +
        scrollState.explode * floor.id * EXPLODE_SPREAD;
    }

    // Fade the floors that are not being explored
    const target = 1 - 0.86 * focus * (isFocus ? 0 : 1);
    fade.current = damp(fade.current, target, 5, clampedDt);
    if (Math.abs(fade.current - applied.current) > 0.004 || Math.abs((isFocus ? focus : 0) - cutApplied.current) > 0.01) {
      applied.current = fade.current;
      cutApplied.current = isFocus ? focus : 0;
      const cut = isFocus ? 1 - 0.82 * focus : 1;
      for (const m of registry.current) {
        const cutFactor = m.userData.cutaway ? cut : 1;
        m.opacity = m.userData.baseOpacity * fade.current * cutFactor;
        m.transparent = m.userData.baseTransparent || fade.current < 0.985;
        m.depthWrite = m.userData.baseDepthWrite && fade.current > 0.55;
      }
    }

    // Roof slab of the focused floor becomes transparent
    const ceil = ceilingMatRef.current;
    if (ceil) {
      const want = scrollState.explode > 0.03 ? (isFocus ? 0.05 : 0.4) : 0;
      ceil.opacity = damp(ceil.opacity, want, 6, clampedDt);
      ceil.visible = ceil.opacity > 0.01;
    }

    // Interior light only for the floor in focus
    if (pointRef.current) {
      const want = isFocus ? focus * 26 : 0;
      pointRef.current.intensity = damp(pointRef.current.intensity, want, 4, clampedDt);
    }
  });

  const pickable = activeSection === 7 && scrollState.explode < 0.2;

  return (
    <group ref={rootRef}>
      <group ref={layers.slab}>
        <FloorSlab ceilingGroupRef={layers.ceiling} ceilingMaterialRef={ceilingMatRef} openRoof={openRoof} />
        {floor.rooms.map((room) => (
          <RoomFloor key={room.id} room={room} floorId={floor.id} interactive={interactive} />
        ))}
      </group>

      <group ref={layers.walls}>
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
            fadeRef={fade}
            floorId={floor.id}
          />
        }
        lightsChildren={
          <AssetInstances
            placements={lightPlacements}
            enabled={assetsEnabled}
            registry={registry}
            fadeRef={fade}
            floorId={floor.id}
          />
        }
      />

      <group ref={layers.utilities}>
        {services && <mesh geometry={services} material={serviceMat} />}
      </group>

      <pointLight
        ref={pointRef}
        position={[0, 2.7, 0]}
        color={warm ? '#ffd3a3' : '#ffe7c4'}
        intensity={0}
        distance={26}
        decay={2}
      />

      {pickable && (
        <mesh
          position={[0, BUILDING.floorHeight / 2, 0]}
          onClick={(e) => {
            e.stopPropagation();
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
