import { Link } from 'react-router-dom';
import { usePageTitle } from '../shared/ui';

const FEATURES = [
  {
    title: 'Compose the scene yourself',
    body: 'Block out subjects, light and camera with real controls instead of hoping a prompt guesses right. Direct the image, then render it.',
  },
  {
    title: 'Current image & video models',
    body: 'Studio routes your scene to today’s best generation models, with side-by-side variations and one-click refinements.',
  },
  {
    title: 'Your files, your machine',
    body: 'Projects stay on your disk in open formats. Export anything, anywhere — no lock-in, no expiring credits on your work.',
  },
];

export default function StudioPage() {
  usePageTitle('Studio');
  return (
    <div className="page">
      <div className="content-head">
        <span className="meta-line">04 / ArtPlugin Studio</span>
        <h1 className="h-display">An AI studio for images and video.</h1>
        <p className="lede">
          ArtPlugin Studio is our generative companion: compose scenes
          yourself, then render them with current image and video models.
          Looking for the native apps? See the{' '}
          <Link to="/apps" style={{ textDecoration: 'underline' }}>Crafting Apps</Link>.
        </p>
        <p className="meta-line">Windows · macOS · Linux · Web</p>
        <div className="suite-btns">
          <Link to="/launch" className="btn-primary">Launch App</Link>
          <Link to="/download" className="btn-ghost">Download Studio</Link>
        </div>
      </div>

      <div className="cards-3">
        {FEATURES.map((f, i) => (
          <div key={f.title} className="info-card">
            <span className="meta-line">{String(i + 1).padStart(2, '0')}</span>
            <h3>{f.title}</h3>
            <p>{f.body}</p>
          </div>
        ))}
      </div>

      <div className="content-head" style={{ borderTop: '1px solid var(--line)' }}>
        <span className="meta-line">Made with ArtPlugin</span>
        <h2 className="h-display" style={{ fontSize: 'clamp(1.6rem,3.5vw,2.4rem)' }}>
          Community creations, coming soon.
        </h2>
        <p className="lede">
          When Studio ships, work made with it will be featured here. Until
          then, this space stays an honest placeholder — no borrowed artwork.
        </p>
      </div>

      <div className="cards-3">
        {['Image studies', 'Short films', 'Worlds & scenes'].map((label, i) => (
          <div key={label} className="info-card" style={{ alignItems: 'center', textAlign: 'center', padding: '3rem 1.5rem' }}>
            <span className="meta-line">Gallery {String(i + 1).padStart(2, '0')}</span>
            <h3>{label}</h3>
            <p>Featured work will appear here once published.</p>
          </div>
        ))}
      </div>

      <div className="cta-band">
        <h2 className="h-display">Start crafting.</h2>
        <p className="lede">
          Launch the web app in your browser, or download the desktop Studio
          when builds are published.
        </p>
        <div className="suite-btns" style={{ justifyContent: 'center' }}>
          <Link to="/launch" className="btn-primary">Launch App</Link>
          <Link to="/download" className="btn-ghost">Download</Link>
        </div>
      </div>
    </div>
  );
}
