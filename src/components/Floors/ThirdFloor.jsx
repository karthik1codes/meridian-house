import { useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, Line } from '@react-three/drei';
import BuildingFloor from '../Building/BuildingFloor';
import { FLOORS } from '../../config/buildingConfig';
import { scrollState, useExperience } from '../../store/useExperience';
import { damp, smoothstep } from '../../lib/math';

const LAYERS = [
  { key: 'slab', label: 'Structural slab', offset: 0, note: 'Concrete · 300 mm' },
  { key: 'walls', label: 'Walls & partitions', offset: 1.55, note: 'Gypsum · glass' },
  { key: 'furniture', label: 'Furniture', offset: 3.1, note: 'Oak · fabric' },
  { key: 'ceiling', label: 'Ceiling', offset: 4.35, note: 'Acoustic raft' },
  { key: 'lights', label: 'Lighting fixtures', offset: 5.05, note: 'Linear LED' },
  { key: 'utilities', label: 'Electrical & services', offset: 5.75, note: 'Duct · conduit' },
];

export default function ThirdFloor() {
  const floor = FLOORS[3];
  const layerRefs = {
    slab: useRef(),
    walls: useRef(),
    furniture: useRef(),
    lights: useRef(),
    ceiling: useRef(),
    utilities: useRef(),
  };
  const amount = useRef(0);
  const [expanded, setExpanded] = useState(false);
  const [isolated, setIsolated] = useState(null);
  const activeSection = useExperience((s) => s.activeSection);
  const activeFloor = useExperience((s) => s.activeFloor);

  useFrame((_, dt) => {
    const inSection = activeSection === 5;
    const target = inSection ? smoothstep(0.14, 0.62, scrollState.local) : 0;
    amount.current = damp(amount.current, target, 4.5, Math.min(dt, 0.1));
    for (const layer of LAYERS) {
      const ref = layerRefs[layer.key];
      if (ref.current) ref.current.position.y = amount.current * layer.offset;
    }
    const next = amount.current > 0.45;
    setExpanded((prev) => (prev === next ? prev : next));
  });

  useEffect(() => {
    for (const layer of LAYERS) {
      const ref = layerRefs[layer.key];
      if (ref.current) ref.current.visible = isolated === null || isolated === layer.key || layer.key === 'slab';
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isolated]);

  const show = activeFloor === 3 && expanded;

  return (
    <BuildingFloor floor={floor} layerRefs={layerRefs}>
      {show && (
        <group>
          {LAYERS.map((layer, i) => {
            const y = layer.offset + 0.4;
            const anchor = [9.5, y, 6.5];
            const label = [14.5, y + 1.1, 8.5];
            return (
              <group key={layer.key}>
                <Line
                  points={[anchor, [anchor[0] + 1.4, anchor[1] + 0.5, anchor[2]], label]}
                  color={isolated === layer.key ? '#d8613b' : '#8b857a'}
                  lineWidth={1}
                  transparent
                  opacity={0.8}
                  depthWrite={false}
                />
                <mesh position={anchor}>
                  <sphereGeometry args={[0.09, 8, 8]} />
                  <meshBasicMaterial color="#d8613b" />
                </mesh>
                <Html position={label} className="layer-label" zIndexRange={[20, 0]}>
                  <button
                    type="button"
                    className={isolated === layer.key ? 'on' : ''}
                    onClick={() => setIsolated((prev) => (prev === layer.key ? null : layer.key))}
                  >
                    <b>{layer.label}</b>
                    <span>{layer.note}</span>
                  </button>
                </Html>
                {i === 0 && null}
              </group>
            );
          })}
          <Html position={[14.5, 7.4, 8.5]} className="layer-label">
            <button type="button" onClick={() => setIsolated(null)}>
              <b>Show all layers</b>
              <span>Reset the exploded assembly</span>
            </button>
          </Html>
        </group>
      )}
    </BuildingFloor>
  );
}
