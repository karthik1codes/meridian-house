import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import GroundFloor from '../Floors/GroundFloor';
import FirstFloor from '../Floors/FirstFloor';
import SecondFloor from '../Floors/SecondFloor';
import ThirdFloor from '../Floors/ThirdFloor';
import FourthFloor from '../Floors/FourthFloor';
import { BUILDING } from '../../config/buildingConfig';
import { scrollState } from '../../store/useExperience';
import { slabGeometry, merge, boxAt } from '../../lib/geometry';
import { damp } from '../../lib/math';

function useRoof() {
  const geo = useMemo(() => slabGeometry(0.35, []), []);
  const parapet = useMemo(
    () =>
      merge([
        boxAt([BUILDING.width, BUILDING.parapet, 0.35], [0, BUILDING.parapet / 2, BUILDING.depth / 2]),
        boxAt([BUILDING.width, BUILDING.parapet, 0.35], [0, BUILDING.parapet / 2, -BUILDING.depth / 2]),
        boxAt([0.35, BUILDING.parapet, BUILDING.depth], [BUILDING.width / 2, BUILDING.parapet / 2, 0]),
        boxAt([0.35, BUILDING.parapet, BUILDING.depth], [-BUILDING.width / 2, BUILDING.parapet / 2, 0]),
      ]),
    [],
  );
  // Metal roofscape: coping, penthouse cladding, plant frames, vents, drains.
  const metal = useMemo(() => {
    const m = [];
    const P = BUILDING.parapet;
    const W = BUILDING.width;
    const D = BUILDING.depth;
    // parapet coping cap
    m.push(boxAt([W + 0.1, 0.07, 0.46], [0, P + 0.035, D / 2]));
    m.push(boxAt([W + 0.1, 0.07, 0.46], [0, P + 0.035, -D / 2]));
    m.push(boxAt([0.46, 0.07, D + 0.1], [W / 2, P + 0.035, 0]));
    m.push(boxAt([0.46, 0.07, D + 0.1], [-W / 2, P + 0.035, 0]));
    // lift / stair overrun cladding bands and door
    for (const y of [0.35, 2.45]) m.push(boxAt([5.5, 0.1, 3.3], [1.9, y, 0.6]));
    m.push(boxAt([0.9, 2.1, 0.06], [1.9, 1.15, 2.22]));
    m.push(boxAt([0.7, 0.05, 0.08], [1.9, 2.1, 2.24]));
    // AHU frames / vents / drains
    for (const x of [-8.7, -7.3]) m.push(boxAt([0.08, 1.0, 1.6], [x, 0.6, -5.6]));
    m.push(boxAt([0.7, 0.05, 0.7], [3.4, 0.62, -6.0]));
    for (const [x, z] of [[-12.5, -7.5], [12.5, -7.5], [-12.5, 7.5], [12.5, 7.5]]) {
      m.push(boxAt([0.22, 0.1, 0.22], [x, 0.06, z]));
    }
    // solar array frame
    for (let i = 0; i < 3; i++) {
      m.push(boxAt([6.0, 0.05, 0.06], [8.6, 0.5, -5.2 + i * 2.1]));
    }
    return merge(m);
  }, []);
  // HVAC / plant bodies and roof pavilion walls.
  const equip = useMemo(() => {
    const e = [];
    e.push(boxAt([3.4, 0.18, 1.7], [-8, 0.09, -5.6])); // plinth
    e.push(boxAt([3.2, 1.15, 1.5], [-8, 0.75, -5.6])); // AHU body
    e.push(boxAt([1.9, 0.8, 1.2], [-4.6, 0.55, -6.4], [0, 0.25, 0])); // second unit
    e.push(boxAt([5.5, 2.8, 3.3], [1.9, 1.4, 0.6])); // overrun volume
    e.push(boxAt([0.55, 0.75, 0.55], [5.6, 0.38, -6.2])); // vent stack
    e.push(boxAt([0.4, 0.5, 0.4], [1.2, 0.25, -7.6]));
    e.push(boxAt([0.9, 0.25, 0.6], [-11.6, 0.13, 4.4])); // skylight curb
    return merge(e);
  }, []);
  // Roof planting along the north parapet.
  const green = useMemo(() => {
    const g = [];
    g.push(boxAt([7.0, 0.42, 0.8], [-4, 0.21, -8.6]));
    for (let i = 0; i < 12; i++) {
      const x = -7.2 + i * 0.6;
      g.push(boxAt([0.5, 0.4, 0.5], [x, 0.62, -8.6], [0, i * 0.7, 0]));
    }
    return merge(g);
  }, []);
  // Solar panels (tilted).
  const solar = useMemo(() => {
    const s = [];
    for (let i = 0; i < 3; i++) {
      s.push(boxAt([5.8, 0.05, 1.8], [8.6, 0.62, -5.2 + i * 2.1], [-0.34, 0, 0]));
    }
    return merge(s);
  }, []);
  // Timber deck inlay and stone planter kerbs on the roof terrace.
  const deck = useMemo(() => {
    const d = [];
    d.push(boxAt([8.2, 0.05, 5.0], [5.0, 0.375, 4.2])); // timber terrace deck
    d.push(boxAt([6.8, 0.36, 0.16], [-4.2, 0.53, -8.05])); // planter kerb
    return merge(d);
  }, []);
  useEffect(() => () => {
    geo.dispose();
    parapet?.dispose();
    metal?.dispose();
    equip?.dispose();
    green?.dispose();
    solar?.dispose();
    deck?.dispose();
  }, [geo, parapet, metal, equip, green, solar, deck]);
  return { geo, parapet, metal, equip, green, solar, deck };
}

function Roof() {
  const { geo, parapet, metal, equip, green, solar, deck } = useRoof();
  const groupRef = useRef();
  const presence = useRef(1);
  const matsRef = useRef([]);

  useFrame((_, dt) => {
    // The roofscape belongs to the complete building only: it is removed in the
    // isolated-floor and exploded modes so it never covers an open floor plate.
    const hidden = scrollState.isolatedFloor !== null || scrollState.explode > 0.03;
    presence.current = damp(presence.current, hidden ? 0 : 1, 10, Math.min(dt, 0.1));
    const o = presence.current;
    for (const m of matsRef.current) {
      m.opacity = o;
      m.transparent = o < 0.99;
      m.depthWrite = o > 0.55;
    }
    if (groupRef.current) groupRef.current.visible = o > 0.04;
  });

  const register = (m) => {
    if (m && !matsRef.current.includes(m)) matsRef.current.push(m);
  };

  return (
    <group ref={groupRef} name="roof" position={[0, BUILDING.floors * BUILDING.floorHeight, 0]}>
      <mesh geometry={geo} castShadow receiveShadow>
        <meshStandardMaterial ref={register} color="#a9a296" roughness={0.92} transparent opacity={1} />
      </mesh>
      {deck && (
        <mesh geometry={deck} castShadow receiveShadow>
          <meshStandardMaterial ref={register} color="#8d6b47" roughness={0.72} transparent opacity={1} />
        </mesh>
      )}
      {parapet && (
        <mesh geometry={parapet} castShadow receiveShadow>
          <meshStandardMaterial ref={register} color="#d2cabb" roughness={0.8} transparent opacity={1} />
        </mesh>
      )}
      {metal && (
        <mesh geometry={metal} castShadow>
          <meshStandardMaterial
            ref={register}
            color="#2d3033"
            roughness={0.36}
            metalness={0.82}
            envMapIntensity={1.15}
            transparent
            opacity={1}
          />
        </mesh>
      )}
      {equip && (
        <mesh geometry={equip} castShadow receiveShadow>
          <meshStandardMaterial
            ref={register}
            color="#bcb9b0"
            roughness={0.5}
            metalness={0.38}
            envMapIntensity={1.0}
            transparent
            opacity={1}
          />
        </mesh>
      )}
      {green && (
        <mesh geometry={green} castShadow receiveShadow>
          <meshStandardMaterial ref={register} color="#5d7747" roughness={0.95} transparent opacity={1} />
        </mesh>
      )}
      {solar && (
        <mesh geometry={solar} castShadow>
          <meshStandardMaterial
            ref={register}
            color="#101c2b"
            roughness={0.16}
            metalness={0.55}
            envMapIntensity={1.5}
            transparent
            opacity={1}
          />
        </mesh>
      )}
    </group>
  );
}

export default function Building() {
  return (
    <group>
      <GroundFloor />
      <FirstFloor />
      <SecondFloor />
      <ThirdFloor />
      <FourthFloor />
      <Roof />
    </group>
  );
}
