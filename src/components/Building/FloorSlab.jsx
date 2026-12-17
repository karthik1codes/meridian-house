import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { BUILDING } from '../../config/buildingConfig';
import { slabGeometry, coreHoles, merge, boxAt } from '../../lib/geometry';
import { floorTexture } from '../../lib/textures';

function fasciaGeometry() {
  const { minX, maxX, minZ, maxZ } = BUILDING.bounds;
  const w = maxX - minX;
  const d = maxZ - minZ;
  const y = 0.16;
  return merge([
    boxAt([w + 0.1, 0.32, 0.12], [0, y, maxZ]),
    boxAt([w + 0.1, 0.32, 0.12], [0, y, minZ]),
    boxAt([0.12, 0.32, d + 0.1], [maxX, y, 0]),
    boxAt([0.12, 0.32, d + 0.1], [minX, y, 0]),
  ]);
}

export default function FloorSlab({ ceilingGroupRef, ceilingMaterialRef, openRoof = false }) {
  const slabGeo = useMemo(() => slabGeometry(BUILDING.slab, coreHoles()), []);
  const fascia = useMemo(() => fasciaGeometry(), []);

  const slabMaterial = useMemo(() => {
    // ExtrudeGeometry UVs are in world metres; 0.25 gives a 4 m texture repeat.
    const map = floorTexture('concrete').clone();
    map.repeat.set(0.22, 0.22);
    map.needsUpdate = true;
    const m = new THREE.MeshStandardMaterial({
      map,
      color: '#c7c2b8',
      roughness: 0.9,
      metalness: 0,
      envMapIntensity: 0.3,
    });
    m.userData.ownedMap = map;
    return m;
  }, []);
  const edgeMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#b3aa9b',
        roughness: 0.82,
        metalness: 0.02,
        envMapIntensity: 0.5,
      }),
    [],
  );
  const ceilingMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#f0ede6',
        roughness: 0.95,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [],
  );

  useEffect(
    () => () => {
      slabGeo.dispose();
      fascia?.dispose();
      slabMaterial.userData.ownedMap?.dispose();
      slabMaterial.dispose();
      edgeMaterial.dispose();
      ceilingMaterial.dispose();
    },
    [slabGeo, fascia, slabMaterial, edgeMaterial, ceilingMaterial],
  );

  useEffect(() => {
    if (ceilingMaterialRef) ceilingMaterialRef.current = ceilingMaterial;
  }, [ceilingMaterial, ceilingMaterialRef]);

  return (
    <group>
      <mesh geometry={slabGeo} material={slabMaterial} castShadow receiveShadow />
      <mesh geometry={fascia} material={edgeMaterial} castShadow />
      {!openRoof && (
        <group ref={ceilingGroupRef} name="ceiling">
          <mesh
            name="ceiling-plate"
            geometry={slabGeo}
            material={ceilingMaterial}
            position={[0, BUILDING.floorHeight - 0.14, 0]}
            scale={[1, 0.4, 1]}
          />
        </group>
      )}
    </group>
  );
}
