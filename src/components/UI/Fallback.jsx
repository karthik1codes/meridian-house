import { FLOORS } from '../../config/buildingConfig';

export default function Fallback() {
  return (
    <div className="fallback">
      <h2>WebGL is not available</h2>
      <p>
        The interactive model needs hardware 3D rendering. The building programme is still
        available below.
      </p>
      <ul>
        {FLOORS.map((f) => (
          <li key={f.id}>
            <b>
              {f.code} · {f.name}
            </b>
            <span>{f.title}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
