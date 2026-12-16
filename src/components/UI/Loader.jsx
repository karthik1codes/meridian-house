import { useExperience } from '../../store/useExperience';

export default function Loader() {
  const ready = useExperience((s) => s.ready);
  return (
    <div className={`loader ${ready ? 'loader--done' : ''}`} aria-hidden={ready}>
      <div className="loader__inner">
        <span className="brand-mark">M</span>
        <b>MERIDIAN HOUSE</b>
        <i>Preparing the architectural model</i>
        <span className="loader__bar">
          <span />
        </span>
      </div>
    </div>
  );
}
