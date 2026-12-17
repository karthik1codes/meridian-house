import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

/**
 * Curtain-wall renderer. Three shared channels per storey:
 *   concrete - warm light-grey stone piers, spandrels and head beams
 *   frame    - charcoal metal mullions, reveals, slab lips and fascias
 *   glass    - low-iron glazing, faded by the cutaway
 */
export default function Facade({ facade }) {
  const concrete = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#cfc9bd',
        roughness: 0.82,
        metalness: 0.04,
        envMapIntensity: 0.7,
      }),
    [],
  );
  const glass = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#8fa9ae',
        roughness: 0.035,
        metalness: 0.12,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
        side: THREE.DoubleSide,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
        envMapIntensity: 1.5,
        ior: 1.52,
      }),
    [],
  );
  const frame = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#26292b',
        roughness: 0.36,
        metalness: 0.82,
        envMapIntensity: 1.1,
      }),
    [],
  );

  useEffect(
    () => () => {
      concrete.dispose();
      glass.dispose();
      frame.dispose();
    },
    [concrete, glass, frame],
  );

  useEffect(() => {
    glass.userData.cutaway = true;
  }, [glass]);

  return (
    <group>
      {facade.concrete && (
        <mesh geometry={facade.concrete} material={concrete} castShadow receiveShadow />
      )}
      {facade.glass.map((geo, i) => geo && <mesh key={i} geometry={geo} material={glass} />)}
      {facade.frame && <mesh geometry={facade.frame} material={frame} castShadow />}
    </group>
  );
}
