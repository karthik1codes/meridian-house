import { useEffect, useMemo } from 'react';
import { Line } from '@react-three/drei';
import { BUILDING } from '../../config/buildingConfig';
import { useExperience } from '../../store/useExperience';
import { floorTexture } from '../../lib/textures';
import { roomFloorGeometry } from '../../lib/geometry';

const ROUGHNESS = {
  carpet: 0.96,
  marble: 0.2,
  tile: 0.32,
  oak: 0.54,
  walnut: 0.5,
  concrete: 0.72,
  deck: 0.72,
  stone: 0.6,
};

export default function RoomFloor({ room, floorId, interactive }) {
  const hovered = useExperience((s) => s.hoveredRoom?.id === room.id);
  const selected = useExperience((s) => s.selectedRoom?.id === room.id);
  const setHovered = useExperience((s) => s.setHoveredRoom);
  const setSelected = useExperience((s) => s.setSelectedRoom);

  const geometry = useMemo(() => roomFloorGeometry(room.w, room.d, room.finish), [room]);
  const map = useMemo(() => floorTexture(room.finish), [room.finish]);
  const outline = useMemo(() => {
    const hw = room.w / 2;
    const hd = room.d / 2;
    const y = 0.06;
    return [
      [-hw, y, -hd],
      [hw, y, -hd],
      [hw, y, hd],
      [-hw, y, hd],
      [-hw, y, -hd],
    ];
  }, [room]);

  const cx = room.x + room.w / 2;
  const cz = room.z + room.d / 2;

  useEffect(() => () => geometry.dispose(), [geometry]);

  const highlight = selected || hovered;

  return (
    <group position={[cx, BUILDING.slab + 0.006, cz]}>
      <mesh
        geometry={geometry}
        receiveShadow
        onPointerOver={
          interactive
            ? (e) => {
                e.stopPropagation();
                setHovered({ ...room, floorId });
              }
            : undefined
        }
        onPointerOut={
          interactive
            ? (e) => {
                e.stopPropagation();
                if (useExperience.getState().hoveredRoom?.id === room.id) setHovered(null);
              }
            : undefined
        }
        onClick={
          interactive
            ? (e) => {
                e.stopPropagation();
                // A click while orbiting is a drag, not a room pick.
                if (e.delta > 4) return;
                setSelected({ ...room, floorId });
              }
            : undefined
        }
      >
        <meshStandardMaterial
          map={map}
          color="#e9e5de"
          roughness={ROUGHNESS[room.finish] ?? 0.7}
          metalness={0.02}
          envMapIntensity={0.55}
          polygonOffset
          polygonOffsetFactor={-2}
          emissive={selected ? '#c0563a' : hovered ? '#d9b18c' : '#000000'}
          emissiveIntensity={selected ? 0.5 : hovered ? 0.28 : 0}
        />
      </mesh>
      {highlight && (
        <Line
          points={outline}
          color={selected ? '#d8613b' : '#fff4e6'}
          lineWidth={selected ? 2.4 : 1.6}
          transparent
          opacity={0.95}
          depthWrite={false}
        />
      )}
    </group>
  );
}
