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
  useEffect(() => () => {
    geo.dispose();
    parapet?.dispose();
  }, [geo, parapet]);
  return { geo, parapet };
}

function Roof() {
  const { geo, parapet } = useRoof();
  const matRef = useRef();
  const groupRef = useRef();
  const opacity = useRef(1);

  useFrame((_, dt) => {
    const hidden = Math.max(scrollState.explode, scrollState.focusAmount);
    opacity.current = damp(opacity.current, 1 - hidden, 6, Math.min(dt, 0.1));
    if (matRef.current) {
      matRef.current.opacity = opacity.current;
      matRef.current.transparent = opacity.current < 0.99;
    }
    if (groupRef.current) groupRef.current.visible = opacity.current > 0.02;
  });

  return (
    <group ref={groupRef} position={[0, BUILDING.floors * BUILDING.floorHeight, 0]}>
      <mesh geometry={geo} castShadow receiveShadow>
        <meshStandardMaterial ref={matRef} color="#d7d2c8" roughness={0.9} transparent opacity={1} />
      </mesh>
      {parapet && (
        <mesh geometry={parapet} castShadow>
          <meshStandardMaterial color="#ded9d0" roughness={0.9} transparent opacity={0.95} />
        </mesh>
      )}
      <mesh position={[0, 0.6, 0]}>
        <boxGeometry args={[4.5, 1.2, 3.2]} />
        <meshStandardMaterial color="#cfcac0" roughness={0.9} />
      </mesh>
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
