import { useEffect } from 'react';
import { FLOORS, FOURTH_FLOOR_LAYERS } from '../../config/buildingConfig';
import { SECTIONS } from '../../config/experienceConfig';
import { useExperience } from '../../store/useExperience';
import { scrollToOverview, scrollToExploded, scrollToFloor } from '../../lib/scrollTo';

const MODES = [
  { id: 'full', tag: 'A', label: 'Full Building' },
  { id: 'isolated', tag: 'B', label: 'Isolated Floor' },
  { id: 'exploded', tag: 'C', label: 'Exploded View' },
];

/**
 * Explicit viewing-mode switcher (works alongside the scroll narrative):
 *   A Full Building  — all five storeys, facade, roof and landscape
 *   B Isolated Floor — only the chosen storey at its true elevation
 *   C Exploded View  — the five storeys lifted apart with level labels
 * In isolated mode it also exposes the floor chips and the plan-cut switch.
 */
export default function ViewModes() {
  const activeSection = useExperience((s) => s.activeSection);
  const activeFloor = useExperience((s) => s.activeFloor);
  const sectionCut = useExperience((s) => s.sectionCut);
  const setSectionCut = useExperience((s) => s.setSectionCut);
  const layerStack = useExperience((s) => s.layerStack);
  const setLayerStack = useExperience((s) => s.setLayerStack);
  const layerIsolate = useExperience((s) => s.layerIsolate);
  const setLayerIsolate = useExperience((s) => s.setLayerIsolate);
  const orbitMode = useExperience((s) => s.orbitMode);
  const setOrbitMode = useExperience((s) => s.setOrbitMode);

  const kind = SECTIONS[activeSection]?.kind ?? 'intro';
  const mode = kind === 'explode' ? 'exploded' : kind === 'floor' ? 'isolated' : 'full';
  const currentFloor = activeFloor ?? 0;

  // Leaving the exploded section closes the optional layer assembly again.
  useEffect(() => {
    if (mode !== 'exploded' && layerStack) setLayerStack(false);
  }, [mode, layerStack, setLayerStack]);

  const pick = (id) => {
    if (id === 'full') scrollToOverview();
    else if (id === 'exploded') scrollToExploded();
    else scrollToFloor(currentFloor);
  };

  return (
    <>
      <div className="view-modes" role="toolbar" aria-label="Viewing modes">
      <div className="view-modes__group">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            className={`view-modes__mode ${mode === m.id ? 'is-active' : ''}`}
            aria-pressed={mode === m.id}
            onClick={() => pick(m.id)}
          >
            <em>{m.tag}</em>
            <span>{m.label}</span>
          </button>
        ))}
      </div>
      {mode === 'isolated' && (
        <div className="view-modes__context">
          <div className="view-modes__floors" role="group" aria-label="Isolated floor">
            {FLOORS.map((f) => (
              <button
                key={f.id}
                type="button"
                className={activeFloor === f.id ? 'is-active' : ''}
                aria-pressed={activeFloor === f.id}
                aria-label={`Isolate ${f.name}`}
                onClick={() => scrollToFloor(f.id)}
              >
                {f.code}
              </button>
            ))}
          </div>
          <button
            type="button"
            className={`view-modes__cut ${sectionCut ? 'is-active' : ''}`}
            aria-pressed={sectionCut}
            onClick={() => setSectionCut(!sectionCut)}
          >
            <svg viewBox="0 0 16 10" width="14" height="9" aria-hidden>
              <path d="M1 1h14M1 9h14" stroke="currentColor" strokeWidth="1.2" strokeDasharray="2.5 2" fill="none" />
              <path d="M8 1v8" stroke="currentColor" strokeWidth="1.2" />
            </svg>
            Plan cut
          </button>
          {/* Compact orbit switch for touch / narrow viewports, where the
              floor-info card (and its orbit button) is not shown. */}
          <button
            type="button"
            className={`view-modes__cut view-modes__orbit ${orbitMode ? 'is-active' : ''}`}
            aria-pressed={orbitMode}
            onClick={() => setOrbitMode(!orbitMode)}
          >
            <svg viewBox="0 0 16 12" width="14" height="10" aria-hidden>
              <ellipse cx="8" cy="6" rx="6.5" ry="3" stroke="currentColor" strokeWidth="1.2" fill="none" />
              <circle cx="8" cy="6" r="1.4" fill="currentColor" />
            </svg>
            {orbitMode ? 'Done orbiting' : 'Orbit'}
          </button>
        </div>
      )}
      {mode === 'exploded' && (
        <div className="view-modes__context">
          <button
            type="button"
            className={`view-modes__cut view-modes__stack ${layerStack ? 'is-active' : ''}`}
            aria-pressed={layerStack}
            onClick={() => setLayerStack(!layerStack)}
          >
            <svg viewBox="0 0 16 12" width="14" height="10" aria-hidden>
              <path d="M2 2.5h12M2 6h12M2 9.5h12" stroke="currentColor" strokeWidth="1.3" fill="none" />
            </svg>
            {layerStack ? 'Close 04 layers' : 'Stack 04 layers'}
          </button>
        </div>
      )}
      </div>
      {mode === 'exploded' && layerStack && (
        <div className="layer-panel" role="group" aria-label="Fourth storey construction layers">
          <div className="layer-panel__head">
            <span className="layer-panel__eyebrow">Level 04 · stacked assembly</span>
            <h4 id="layer-panel-title">Construction layers</h4>
          </div>
          <ul className="layer-panel__list" aria-labelledby="layer-panel-title">
            {FOURTH_FLOOR_LAYERS.map((layer) => {
              const on = layerIsolate === layer.key;
              return (
                <li key={layer.key}>
                  <button
                    type="button"
                    className={`layer-panel__row ${on ? 'is-on' : ''}`}
                    aria-pressed={on}
                    onClick={() => setLayerIsolate(on ? null : layer.key)}
                  >
                    <span className="layer-panel__bullet" aria-hidden />
                    <span className="layer-panel__name">{layer.label}</span>
                    <span className="layer-panel__note">{layer.note}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <button
            type="button"
            className="layer-panel__reset"
            disabled={layerIsolate === null}
            onClick={() => setLayerIsolate(null)}
          >
            Show all layers
          </button>
        </div>
      )}
    </>
  );
}
