import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { stairGeometry, liftGeometry } from '../../lib/geometry';
import { hasAsset } from '../../config/assetCatalog';

let cache = null;
function sharedCore() {
  if (!cache) cache = { stair: stairGeometry(), lift: liftGeometry() };
  return cache;
}

export default function Core() {
  const { stair, lift } = useMemo(() => sharedCore(), []);
  const concrete = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#cfcabf', roughness: 0.88 }),
    [],
  );
  const metal = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#8f9296', roughness: 0.3, metalness: 0.85 }),
    [],
  );
  const dark = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#43474a', roughness: 0.4, metalness: 0.7 }),
    [],
  );

  useEffect(
    () => () => {
      concrete.dispose();
      metal.dispose();
      dark.dispose();
    },
    [concrete, metal, dark],
  );

  return (
    <group>
      {!hasAsset('staircase') && <mesh geometry={stair} material={concrete} castShadow receiveShadow />}
      <mesh geometry={lift.shaft} material={concrete} castShadow receiveShadow />
      {!hasAsset('elevator-door') && <mesh geometry={lift.doors} material={metal} />}
      {!hasAsset('staircase') && (
        <mesh position={[0, 1.65, 0]} material={dark}>
          <boxGeometry args={[0.06, 3.2, 0.12]} />
        </mesh>
      )}
    </group>
  );
}
