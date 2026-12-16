export default function Header() {
  return (
    <header className="site-header">
      <div className="brand">
        <span className="brand-mark">M</span>
        <span className="brand-text">
          <b>MERIDIAN HOUSE</b>
          <i>Architectural visualisation · 2026</i>
        </span>
      </div>
      <div className="header-meta">
        <span>05 floors</span>
        <span className="sep" />
        <span>30 × 20 m</span>
        <span className="sep" />
        <span className="live">
          <span className="live-dot" />
          Interactive 3D
        </span>
      </div>
    </header>
  );
}
