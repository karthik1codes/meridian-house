import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import BuildingFloor from '../Building/BuildingFloor';
import { BUILDING, FLOORS } from '../../config/buildingConfig';
import { scrollState, useExperience } from '../../store/useExperience';
import { damp, smoothstep } from '../../lib/math';

const BLUE = new THREE.Color('#34506a');
const CYAN = new THREE.Color('#8fb6cc');

function blueprintGeometry(floor) {
  const pts = [];
  const seg = (a, b) => pts.push(a[0], a[1], a[2], b[0], b[1], b[2]);
  const y = BUILDING.slab + 0.035;
  for (const room of floor.rooms) {
    const x0 = room.x;
    const x1 = room.x + room.w;
    const z0 = room.z;
    const z1 = room.z + room.d;
    seg([x0, y, z0], [x1, y, z0]);
    seg([x1, y, z0], [x1, y, z1]);
    seg([x1, y, z1], [x0, y, z1]);
    seg([x0, y, z1], [x0, y, z0]);
  }
  // structural grid
  const gy = 0.02;
  for (let x = -12; x <= 12; x += 6) seg([x, gy, -10], [x, gy, 10]);
  for (let z = -10; z <= 10; z += 5) seg([-15, gy, z], [15, gy, z]);
  // slab perimeter
  seg([-15, y, -10], [15, y, -10]);
  seg([15, y, -10], [15, y, 10]);
  seg([15, y, 10], [-15, y, 10]);
  seg([-15, y, 10], [-15, y, -10]);
  // dimension lines
  const dz = 13;
  seg([-15, 0.03, dz], [15, 0.03, dz]);
  for (const x of [-15, 0, 15]) seg([x, 0.03, dz - 0.5], [x, 0.03, dz + 0.5]);
  const dx = 17;
  seg([dx, 0.03, -10], [dx, 0.03, 10]);
  for (const z of [-10, 0, 10]) seg([dx - 0.5, 0.03, z], [dx + 0.5, 0.03, z]);
  // height dimension at the corner
  seg([-17, 0, 12], [-17, BUILDING.floorHeight, 12]);
  seg([-17.4, 0, 12], [-16.6, 0, 12]);
  seg([-17.4, BUILDING.floorHeight, 12], [-16.6, BUILDING.floorHeight, 12]);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  return g;
}

export default function SecondFloor() {
  const floor = FLOORS[2];
  const registryRef = useRef([]);
  const reveal = useRef(1);
  const lineMat = useRef();
  const [phase, setPhase] = useState('built');
  const activeSection = useExperience((s) => s.activeSection);
  const activeFloor = useExperience((s) => s.activeFloor);
  const bpGeo = useMemo(() => blueprintGeometry(floor), [floor]);

  useEffect(() => () => bpGeo.dispose(), [bpGeo]);

  useFrame((_, dt) => {
    const inSection = activeSection === 4;
    // When inside the "Blueprint to Built" section, r scrolls from 0 to 1;
    // otherwise target 1 so materials snap to their base colors immediately.
    const target = inSection ? smoothstep(0.28, 0.8, scrollState.local) : 1;
    reveal.current = damp(reveal.current, target, 4.5, Math.min(dt, 0.1));
    const r = reveal.current;

    for (const m of registryRef.current) {
      if (!m.userData.baseColor || m.userData.baseOpacity === 0) continue;
      if (inSection) {
        // Blueprint phase: blend from base color toward the ink-blue palette.
        m.color.copy(BLUE).lerp(m.userData.baseColor, r);
        if (m.userData.baseEmissive) {
          m.emissive.copy(CYAN).lerp(m.userData.baseEmissive, r);
          m.emissiveIntensity = (1 - r) * 0.22 + m.userData.baseEmissiveIntensity * r;
        }
        if (m.roughness !== undefined && m.userData.baseRoughness !== undefined) {
          m.roughness = 0.5 * (1 - r) + m.userData.baseRoughness * r;
        }
      } else {
        // Outside the blueprint section: force materials back to their base colors
        // so the second floor displays in its normal palette, not blue.
        m.color.copy(m.userData.baseColor);
        if (m.userData.baseEmissive) {
          m.emissive.copy(m.userData.baseEmissive);
          m.emissiveIntensity = m.userData.baseEmissiveIntensity;
        }
        if (m.roughness !== undefined && m.userData.baseRoughness !== undefined) {
          m.roughness = m.userData.baseRoughness;
        }
      }
    }
    if (lineMat.current) lineMat.current.opacity = (1 - r) * 0.9;

    const nextPhase = r < 0.5 ? 'blueprint' : 'built';
    setPhase((prev) => (prev === nextPhase ? prev : nextPhase));
  });

  const showLabels = activeFloor === 2;

  return (
    <BuildingFloor floor={floor} registryRef={registryRef}>
      <lineSegments geometry={bpGeo}>
        <lineBasicMaterial
          ref={lineMat}
          color="#a3c6d6"
          transparent
          opacity={0.9}
          depthWrite={false}
        />
      </lineSegments>

      {showLabels && (
        <group>
          <Html position={[0, 0.1, 13.4]} center className="bp-dim">
            30 000
          </Html>
          <Html position={[17.6, 0.1, 0]} center className="bp-dim">
            20 000
          </Html>
          <Html position={[-17.6, BUILDING.floorHeight / 2, 12]} center className="bp-dim">
            3 600
          </Html>
          {floor.rooms.map((room) => (
            <Html
              key={room.id}
              position={[room.x + room.w / 2, 0.55, room.z + room.d / 2]}
              center
              className={`bp-room ${phase}`}
            >
              <b>{room.name}</b>
              <span>{room.area} m²</span>
            </Html>
          ))}
          <Html position={[-13.4, 0.4, -12.4]} className={`bp-note ${phase}`}>
            PLAN 02 · DEVELOPMENT FLOOR · 1:100
          </Html>
        </group>
      )}
    </BuildingFloor>
  );
}
