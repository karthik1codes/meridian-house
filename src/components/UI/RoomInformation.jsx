import { useMemo } from 'react';
import { useExperience } from '../../store/useExperience';
import { roomAssets } from '../../lib/roomAssets';

export default function RoomInformation() {
  const hovered = useExperience((s) => s.hoveredRoom);
  const selected = useExperience((s) => s.selectedRoom);
  const clear = useExperience((s) => s.clearSelectedRoom);
  const room = selected ?? hovered;
  const floorId = room?.floorId ?? 0;
  const roomId = room?.id;
  const assets = useMemo(() => (roomId ? roomAssets(floorId, roomId) : []), [floorId, roomId]);
  if (!room) return null;

  return (
    <aside className={`room-info ${selected ? 'room-info--selected' : ''}`}>
      <div className="room-info__meta">
        <span>Floor {String(room.floorId).padStart(2, '0')}</span>
        <span>{room.area.toFixed(1)} m²</span>
      </div>
      <h4>{room.name}</h4>
      <p>{room.purpose || 'Programmed space'}</p>
      {assets.length > 0 && (
        <ul className="room-info__assets" aria-label="Modelled assets in this room">
          {assets.map((a) => (
            <li key={a.id} className={`room-info__asset room-info__asset--${a.category}`}>
              {a.label}
              {a.count > 1 && <em>×{a.count}</em>}
            </li>
          ))}
        </ul>
      )}
      {selected ? (
        <button type="button" className="btn btn--small" onClick={clear}>
          Exit room inspection
        </button>
      ) : (
        <span className="room-info__hint">Click to inspect</span>
      )}
    </aside>
  );
}
