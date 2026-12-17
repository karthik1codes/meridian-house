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
  const stone = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#d2cabd',
        roughness: 0.88,
        metalness: 0.02,
        envMapIntensity: 0.45,
      }),
    [],
  );
  const bronze = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#b08f65',
        roughness: 0.32,
        metalness: 0.86,
        envMapIntensity: 1.1,
      }),
    [],
  );
  const dark = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#2f3235', roughness: 0.42, metalness: 0.72 }),
    [],
  );

  useEffect(
    () => () => {
      stone.dispose();
      bronze.dispose();
      dark.dispose();
    },
    [stone, bronze, dark],
  );

  return (
    <group>
      {!hasAsset('staircase') && <mesh geometry={stair} material={stone} castShadow receiveShadow />}
      <mesh geometry={lift.shaft} material={stone} castShadow receiveShadow />
      {!hasAsset('elevator-door') && <mesh geometry={lift.doors} material={bronze} />}
      {!hasAsset('staircase') && (
        <mesh position={[0, 1.65, 0]} material={dark}>
          <boxGeometry args={[0.06, 3.2, 0.12]} />
        </mesh>
      )}
    </group>
  );
}
