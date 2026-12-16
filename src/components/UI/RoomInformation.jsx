import { useExperience } from '../../store/useExperience';

export default function RoomInformation() {
  const hovered = useExperience((s) => s.hoveredRoom);
  const selected = useExperience((s) => s.selectedRoom);
  const clear = useExperience((s) => s.clearSelectedRoom);
  const room = selected ?? hovered;
  if (!room) return null;

  return (
    <aside className={`room-info ${selected ? 'room-info--selected' : ''}`}>
      <div className="room-info__meta">
        <span>Floor {String(room.floorId).padStart(2, '0')}</span>
        <span>{room.area.toFixed(1)} m²</span>
      </div>
      <h4>{room.name}</h4>
      <p>{room.purpose || 'Programmed space'}</p>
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
