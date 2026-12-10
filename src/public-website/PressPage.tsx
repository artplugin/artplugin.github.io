import { usePageTitle } from '../shared/ui';

const SWATCHES = [
  { name: 'Ink', hex: '#101014', chip: '#101014' },
  { name: 'Paper', hex: '#F2F1EE', chip: '#F2F1EE' },
  { name: 'Accent Blue', hex: '#2D81FF', chip: '#2D81FF' },
];

export default function PressPage() {
  usePageTitle('Press Kit');
  return (
    <div className="page">
      <div className="content-head">
        <span className="meta-line">01 / Press Kit</span>
        <h1 className="h-display">Press kit.</h1>
        <p className="lede">
          The ArtPlugin name, mark and colors — everything a publication
          needs to cover the ecosystem correctly.
        </p>
      </div>

      <div className="content-head" style={{ borderBottom: 0 }}>
        <span className="meta-line">The mark</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          <span className="logo-mark" style={{ width: 54, height: 54, fontSize: '1.9rem' }} aria-hidden="true">A</span>
          <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '2rem' }}>
            ArtPlugin
          </span>
        </div>
        <p className="lede" style={{ fontSize: '0.98rem' }}>
          Always write the name as one word — <strong>ArtPlugin</strong> (capital A, capital P),
          exactly as shown. Never split it into two words or add suffix words after it.
        </p>
      </div>

      <div className="swatch-grid">
        {SWATCHES.map((s) => (
          <div key={s.name} className="swatch">
            <div className="sw-chip" style={{ background: s.chip }} />
            <div className="sw-name">{s.name}</div>
            <div className="sw-hex">{s.hex}</div>
          </div>
        ))}
      </div>

      <div className="cards-3">
        <div className="info-card">
          <h3>Do</h3>
          <p>Use the mark on plain Ink or Paper backgrounds, with clear space equal to the height of the “A” on all sides.</p>
        </div>
        <div className="info-card">
          <h3>Don’t</h3>
          <p>Don’t stretch, recolor or outline the mark, and don’t place it on busy photography. Don’t add words after ArtPlugin.</p>
        </div>
        <div className="info-card">
          <h3>Talk to a human</h3>
          <p>
            Press contact opens with the first public builds. Until then,
            this page is the complete brand reference.
          </p>
        </div>
      </div>
    </div>
  );
}
