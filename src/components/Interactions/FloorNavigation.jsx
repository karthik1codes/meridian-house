import { FLOORS } from '../../config/buildingConfig';
import { SECTIONS } from '../../config/experienceConfig';
import { useExperience } from '../../store/useExperience';
import { scrollToFloor, scrollToOverview } from '../../lib/scrollTo';

export default function FloorNavigation() {
  const activeFloor = useExperience((s) => s.activeFloor);
  const activeSection = useExperience((s) => s.activeSection);

  const progress =
    activeFloor != null
      ? (activeFloor + 1) / FLOORS.length
      : (activeSection + 1) / SECTIONS.length;

  return (
    <nav className="floor-nav" aria-label="Floors">
      <button type="button" className="floor-nav__top" onClick={scrollToOverview}>
        Overview
      </button>
      <div className="floor-nav__body">
        <div className="floor-nav__rail" aria-hidden>
          <span style={{ height: `${progress * 100}%` }} />
        </div>
        <ul>
          {FLOORS.map((floor) => (
            <li key={floor.id}>
              <button
                type="button"
                className={activeFloor === floor.id ? 'active' : ''}
                onClick={() => scrollToFloor(floor.id)}
              >
                <span className="num">{floor.code}</span>
                <span className="name">{floor.short}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
