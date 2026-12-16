import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

export default function Facade({ facade }) {
  const concrete = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#d3ccc0', roughness: 0.9 }),
    [],
  );
  const glass = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#7d9aa2',
        roughness: 0.04,
        metalness: 0.25,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
        side: THREE.DoubleSide,
        clearcoat: 1,
        clearcoatRoughness: 0.06,
      }),
    [],
  );
  const frame = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#2e3234', roughness: 0.4, metalness: 0.7 }),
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
      {facade.glass.map(
        (geo, i) => geo && <mesh key={i} geometry={geo} material={glass} />,
      )}
      {facade.frame && <mesh geometry={facade.frame} material={frame} castShadow />}
    </group>
  );
}
