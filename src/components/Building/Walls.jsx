import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

/**
 * Interior partitions: matte warm-white plaster walls, pale low-iron glass
 * screens and slender graphite frames.
 */
export default function Walls({ walls }) {
  const solid = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#eae5db',
        roughness: 0.94,
        metalness: 0,
        envMapIntensity: 0.28,
      }),
    [],
  );
  const glass = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#b3c3c6',
        roughness: 0.06,
        metalness: 0.03,
        transparent: true,
        opacity: 0.15,
        depthWrite: false,
        side: THREE.DoubleSide,
        clearcoat: 0.7,
        clearcoatRoughness: 0.08,
        envMapIntensity: 1.05,
        ior: 1.5,
      }),
    [],
  );
  const frame = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#33363a',
        roughness: 0.38,
        metalness: 0.72,
        envMapIntensity: 0.9,
      }),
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
      {walls.glass && (
        <mesh geometry={walls.glass} material={glass} renderOrder={1} />
      )}
      {walls.frame && <mesh geometry={walls.frame} material={frame} castShadow />}
    </group>
  );
}
