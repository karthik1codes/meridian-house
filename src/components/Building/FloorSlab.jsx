import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { BUILDING } from '../../config/buildingConfig';
import { slabGeometry, coreHoles, merge, boxAt } from '../../lib/geometry';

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

  const slabMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#cfc8bb',
        roughness: 0.92,
        metalness: 0,
      }),
    [],
  );
  const edgeMaterial = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#aaa294', roughness: 0.85 }),
    [],
  );
  const ceilingMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#efece4',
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
        <group ref={ceilingGroupRef}>
          <mesh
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
