import { FLOORS } from '../../config/buildingConfig';
import { SECTIONS } from '../../config/experienceConfig';
import { scrollToFloor } from '../../lib/scrollTo';
import { useExperience } from '../../store/useExperience';

function FloorButtons() {
  return (
    <div className="final-floors">
      {FLOORS.map((f) => (
        <button key={f.id} type="button" onClick={() => scrollToFloor(f.id)}>
          <span>{f.code}</span>
          {f.short}
        </button>
      ))}
    </div>
  );
}

export default function Sections() {
  const activeSection = useExperience((s) => s.activeSection);
  return (
    <main id="scroll-root">
      {SECTIONS.map((section, index) => {
        const height = { height: `${section.height}vh` };
        const live = activeSection === index ? ' is-active' : '';
        if (section.kind === 'intro') {
          return (
            <section
              key={section.id}
              id={`section-${section.id}`}
              data-scroll-section
              className={`scroll-section scroll-section--intro${live}`}
              style={height}
            >
              <div className="hero">
                <span className="eyebrow">{section.eyebrow}</span>
                <h1>
                  Explore the
                  <br />
                  <em>Architecture</em>
                </h1>
                <p>{section.body}</p>
              </div>
            </section>
          );
        }
        return (
          <section
            key={section.id}
            id={`section-${section.id}`}
            data-scroll-section
            className={`scroll-section ${section.kind === 'final' ? 'scroll-section--final' : ''}${live}`}
            style={height}
          >
            <div
              className={`caption ${index % 2 === 0 ? 'caption--left' : 'caption--right'}`}
              data-section-caption
            >
              <span className="eyebrow">{section.eyebrow}</span>
              <h2>{section.title}</h2>
              <p>{section.body}</p>
              <span className="note">{section.note}</span>
              {section.kind === 'final' && <FloorButtons />}
            </div>
          </section>
        );
      })}
    </main>
  );
}
