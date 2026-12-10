import { Link } from 'react-router-dom';

const PRODUCT = [
  { label: 'Apps', to: '/apps' },
  { label: 'Studio', to: '/studio' },
  { label: 'Pricing', to: '/pricing' },
  { label: 'Download', to: '/download' },
  { label: 'Launch App', to: '/launch' },
];

const RESOURCES = [
  { label: 'Tutorials', to: '/tutorials' },
  { label: 'News', to: '/news' },
  { label: 'FAQ', to: '/faq' },
  { label: 'Press Kit', to: '/press-kit' },
  { label: 'Support', to: '/support' },
];

export default function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="site-footer">
      <div className="footer-grid">
        <div className="footer-brand">
          <Link to="/" className="logo-cell footer-logo" aria-label="ArtPlugin home">
            <span className="logo-mark" aria-hidden="true">A</span>
            <span className="logo-word">ArtPlugin</span>
          </Link>
          <p className="footer-tag">Capable creative tools — for people, and the AI agents working beside them.</p>
        </div>
        <nav className="footer-col" aria-label="Product">
          <h3>Product</h3>
          {PRODUCT.map((l) => (
            <Link key={l.label} to={l.to}>{l.label}</Link>
          ))}
        </nav>
        <nav className="footer-col" aria-label="Resources">
          <h3>Resources</h3>
          {RESOURCES.map((l) => (
            <Link key={l.label} to={l.to}>{l.label}</Link>
          ))}
        </nav>
        <div className="footer-col">
          <h3>Your files, your machine</h3>
          <p className="footer-note">
            ArtPlugin apps run locally and keep your work on your disk.
            Nothing is uploaded unless you ask for it.
          </p>
          <Link to="/download" className="footer-cta">Get the apps →</Link>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© {year} ArtPlugin</span>
        <span className="footer-bottom-note">Create Beyond Limits.</span>
      </div>
    </footer>
  );
}
