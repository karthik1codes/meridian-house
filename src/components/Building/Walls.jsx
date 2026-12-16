import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

export default function Walls({ walls }) {
  const solid = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#f3f0e9', roughness: 0.94 }),
    [],
  );
  const glass = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#b8d2d6',
        roughness: 0.06,
        metalness: 0,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        side: THREE.DoubleSide,
        clearcoat: 1,
        clearcoatRoughness: 0.1,
      }),
    [],
  );
  const frame = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#3b3d3e', roughness: 0.45, metalness: 0.6 }),
    [],
  );

  useEffect(
    () => () => {
      solid.dispose();
      glass.dispose();
      frame.dispose();
    },
    [solid, glass, frame],
  );

  return (
    <group>
      {walls.solid && <mesh geometry={walls.solid} material={solid} castShadow receiveShadow />}
      {walls.glass && <mesh geometry={walls.glass} material={glass} />}
      {walls.frame && <mesh geometry={walls.frame} material={frame} castShadow />}
    </group>
  );
}
