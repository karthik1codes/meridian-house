import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { facadeStoneTexture, slatTexture, signTexture } from '../../lib/textures';

/**
 * Exterior envelope renderer (see `buildFacade` in lib/geometry.js).
 *
 * Seven merged channels per storey:
 *   stone  - warm limestone cladding with a tiled ashlar map
 *   metal  - dark graphite framing / reveals / canopy slab
 *   fin    - champagne-bronze accent fins, trim and door pulls
 *   glass  - blue-grey low-iron glazing recessed behind the fins
 *   soffit - timber slat ceiling under the entrance canopy
 *   lamp   - warm canopy downlights
 *   sign   - "MERIDIAN HOUSE" lettering on the entrance sign band
 */
export default function Facade({ facade }) {
  const mats = useMemo(() => {
    const stoneMap = facadeStoneTexture();
    const slatMap = slatTexture();
    const signMap = signTexture('MERIDIAN HOUSE', {
      sub: 'BENGALURU',
      width: 1024,
      height: 128,
      size: 66,
      spacing: 17,
    });
    return {
      stone: new THREE.MeshStandardMaterial({
        map: stoneMap,
        roughness: 0.86,
        metalness: 0.02,
        envMapIntensity: 0.55,
      }),
      metal: new THREE.MeshStandardMaterial({
        color: '#33373b',
        roughness: 0.46,
        metalness: 0.62,
        envMapIntensity: 0.85,
      }),
      fin: new THREE.MeshStandardMaterial({
        color: '#b39062',
        roughness: 0.32,
        metalness: 0.82,
        envMapIntensity: 1.0,
      }),
      glass: new THREE.MeshPhysicalMaterial({
        color: '#a9b9bc',
        roughness: 0.06,
        metalness: 0.06,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        side: THREE.DoubleSide,
        clearcoat: 0.8,
        clearcoatRoughness: 0.06,
        envMapIntensity: 1.25,
        ior: 1.52,
      }),
      canopy: new THREE.MeshStandardMaterial({
        color: '#4a4f53',
        roughness: 0.58,
        metalness: 0.25,
        envMapIntensity: 0.6,
      }),
      soffit: new THREE.MeshStandardMaterial({
        map: slatMap,
        roughness: 0.72,
        metalness: 0,
        envMapIntensity: 0.4,
      }),
      lamp: new THREE.MeshStandardMaterial({
        color: '#fff1d6',
        emissive: '#ffd9a4',
        emissiveIntensity: 2.4,
        roughness: 0.5,
      }),
      sign: new THREE.MeshBasicMaterial({
        map: signMap,
        transparent: true,
        toneMapped: false,
        depthWrite: false,
      }),
    };
  }, []);

  useEffect(
    () => () => {
      Object.values(mats).forEach((m) => m.dispose());
    },
    [mats],
  );

  return (
    <group>
      {facade.stone && <mesh geometry={facade.stone} material={mats.stone} castShadow receiveShadow />}
      {facade.metal && <mesh geometry={facade.metal} material={mats.metal} castShadow receiveShadow />}
      {facade.fin && <mesh geometry={facade.fin} material={mats.fin} castShadow />}
      {facade.canopy && <mesh geometry={facade.canopy} material={mats.canopy} castShadow receiveShadow />}
      {facade.soffit && <mesh geometry={facade.soffit} material={mats.soffit} />}
      {facade.lamp && <mesh geometry={facade.lamp} material={mats.lamp} />}
      {facade.sign && <mesh geometry={facade.sign} material={mats.sign} renderOrder={2} />}
      {facade.glass && <mesh geometry={facade.glass} material={mats.glass} renderOrder={1} />}
    </group>
  );
}
