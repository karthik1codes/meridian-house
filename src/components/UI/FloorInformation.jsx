import { FLOORS, totalRoomArea } from '../../config/buildingConfig';
import { useExperience } from '../../store/useExperience';

export default function FloorInformation() {
  const activeFloor = useExperience((s) => s.activeFloor);
  const orbitMode = useExperience((s) => s.orbitMode);
  const selectedRoom = useExperience((s) => s.selectedRoom);
  const setOrbitMode = useExperience((s) => s.setOrbitMode);

  const floor = FLOORS.find((f) => f.id === activeFloor);
  if (!floor || selectedRoom) return null;

  const area = totalRoomArea(floor);

  return (
    <aside className="floor-info">
      <div className="floor-info__head">
        <span className="floor-info__code">{floor.code}</span>
        <div>
          <h3>{floor.name}</h3>
          <p>{floor.styleLabel}</p>
        </div>
      </div>
      <div className="floor-info__stats">
        <div>
          <b>{area.toFixed(0)}</b>
          <span>m² programmed</span>
        </div>
        <div>
          <b>{floor.rooms.length}</b>
          <span>spaces</span>
        </div>
        <div>
          <b>3.6</b>
          <span>m storey height</span>
        </div>
      </div>
      <p className="floor-info__desc">{floor.description}</p>
      <div className="floor-info__actions">
        <button
          type="button"
          className={orbitMode ? 'btn on' : 'btn'}
          onClick={() => setOrbitMode(!orbitMode)}
        >
          {orbitMode ? 'Done orbiting' : 'Orbit this floor'}
        </button>
        <span className="hint">Drag to rotate · scroll to continue</span>
      </div>
    </aside>
  );
}
