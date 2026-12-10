import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getCatalog, getSiteSettings, type AppWithAssets } from '../shared/data';
import AppCard from '../shared/AppCard';
import { AppIcon, SectionHead, ShareBar, usePageTitle } from '../shared/ui';

const PRINCIPLES = [
  {
    title: 'Open by default',
    body: 'Your files live in open, documented formats on your own disk. Read them, copy them, archive them — they are yours, forever.',
  },
  {
    title: 'Native, not wrapped',
    body: 'Every ArtPlugin app is built natively for its platform, so it stays fast, stable and pleasant on everyday machines.',
  },
  {
    title: 'Familiar from day one',
    body: 'Tools, shortcuts and habits you already know — learned in other editors — carry straight over. No re-learning tax.',
  },
  {
    title: 'Your files, your machine',
    body: 'Editing happens locally. No uploads, no queues, no connection required. Your work never leaves home unless you send it.',
  },
  {
    title: 'Agent-ready',
    body: 'Every app exposes clean plugin and automation interfaces, so AI agents can work alongside you through the same machinery.',
  },
  {
    title: 'Also in your browser',
    body: 'Selected apps ship a web build you can run anywhere — or host yourself. The desktop apps remain the full experience.',
  },
];

const FLOAT_LINKS = [
  { label: 'ArtPlugin', id: 'home' },
  { label: 'Apps', id: 'suite' },
  { label: 'Lineup', id: 'lineup' },
  { label: 'Principles', id: 'principles' },
  { label: 'Studio', id: 'studio' },
  { label: 'Get Started', id: 'get-started' },
];

function FloatIndex() {
  const [here, setHere] = useState('home');
  useEffect(() => {
    const onScroll = () => {
      let current = 'home';
      for (const l of FLOAT_LINKS) {
        const el = document.getElementById(l.id);
        if (el && el.getBoundingClientRect().top <= 140) current = l.id;
      }
      setHere(current);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return (
    <nav className="float-index" aria-label="On this page">
      {FLOAT_LINKS.map((l) => (
        <a
          key={l.id}
          href={`#${l.id}`}
          className={(here === l.id ? 'is-here ' : '') + (l.id === 'home' ? 'fi-brand' : '')}
        >
          {l.label}
        </a>
      ))}
    </nav>
  );
}

export default function Homepage() {
  usePageTitle();
  const [apps, setApps] = useState<AppWithAssets[]>([]);
  const [homepageCount, setHomepageCount] = useState(17);
  useEffect(() => {
    let alive = true;
    Promise.all([getCatalog(), getSiteSettings()]).then(([rows, settings]) => {
      if (!alive) return;
      setApps(rows);
      setHomepageCount(settings.homepageCount);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Lineup = featured apps when the Admin Panel marks any, else the full
  // published catalog (only admin-added apps) — capped by settings count.
  const ordered = apps;
  const featuredApps = ordered.filter((a) => a.isFeatured);
  const lineup = (featuredApps.length > 0 ? featuredApps : ordered).slice(
    0,
    Math.min(homepageCount, ordered.length),
  );

  return (
    <div className="page">
      <FloatIndex />

      {/* ---------- Hero ---------- */}
      <section className="hero" id="home">
        <div className="hero-wordmark">ArtPlugin</div>
        <h1 className="hero-tagline">Create Beyond Limits.</h1>
        <p className="hero-sub">
          ArtPlugin builds creative applications for people — and for the AI
          agents working beside them. Free to start, local-first, and yours
          to keep.
        </p>
        <div className="hero-ctas">
          <Link to="/download" className="btn-primary">Download Launcher</Link>
          <Link to="/apps" className="btn-ghost">Explore Crafting Apps</Link>
        </div>
        <p className="hero-micro">
          Installers are published app by app as builds land —{' '}
          <Link to="/download">see all downloads</Link>
        </p>
        <p className="platform-line">Windows · macOS · Linux · Web</p>
      </section>

      {/* ---------- 01 / Crafting apps + matrix ---------- */}
      <section className="section" id="suite">
        <SectionHead index="01" label="Crafting Apps" note="One ecosystem · Your apps" />
        <div className="suite-grid">
          <div className="suite-copy">
            <h2 className="h-display">Creative apps. One ecosystem.</h2>
            <p className="lede">
              Every ArtPlugin application is a complete tool on its own —
              added and published by you in the Admin Panel, and all sharing
              files, habits and one calm design language.
            </p>
            <div className="suite-btns">
              <Link to="/download" className="btn-primary">Get the Launcher</Link>
              <Link to="/studio" className="btn-ghost">ArtPlugin Studio</Link>
            </div>
            <p className="suite-note">
              <strong>Recommended:</strong> one launcher installs every app and
              keeps them all up to date. Each app also gets its own installers
              on its page as they are published. <Link to="/apps">Learn more</Link>
            </p>
            <ShareBar text="ArtPlugin — creative apps, one ecosystem." />
          </div>
          <div className="matrix" aria-label="All ArtPlugin apps">
            {apps.length === 0 ? (
              <p className="suite-note">No applications available yet.</p>
            ) : (
              apps.map((app) => (
                <Link key={app.slug} to={`/apps/${app.slug}`} className="app-tile">
                  <AppIcon app={app} iconUrl={app.iconUrl} />
                  <span className="tile-label">{app.name}</span>
                </Link>
              ))
            )}
          </div>
        </div>
      </section>

      {/* ---------- 02 / The lineup ---------- */}
      <section className="section" id="lineup">
        <SectionHead index="02" label="The Lineup" note="Pick a tool to explore" />
        <div className="wrap" style={{ paddingBottom: 0 }}>
          <h2 className="h-display">Pick a craft to explore.</h2>
        </div>
        {lineup.length === 0 ? (
          <div className="wrap">
            <div className="empty-panel">
              <strong>No applications available yet.</strong>
              Applications appear here once they are added and published in
              the Admin Panel.
            </div>
          </div>
        ) : (
          <div className="lineup-grid">
            {lineup.map((app, i) => (
              <AppCard key={app.slug} app={app} index={i} iconUrl={app.iconUrl} />
            ))}
          </div>
        )}
      </section>

      {/* ---------- 03 / Principles ---------- */}
      <section className="section" id="principles">
        <SectionHead index="03" label="Principles" note="Shared by every ArtPlugin app" />
        <div className="wrap" style={{ paddingBottom: 0 }}>
          <h2 className="h-display">Built to last.</h2>
          <p className="lede" style={{ marginTop: '0.8rem' }}>
            Every ArtPlugin application is held to the same small set of rules —
            so the whole family feels like one product, because it is one.
          </p>
        </div>
        <div className="principles-grid">
          {PRINCIPLES.map((p, i) => (
            <div key={p.title} className="principle-card">
              <span className="p-num">{String(i + 1).padStart(2, '0')}</span>
              <h3>{p.title}</h3>
              <p>{p.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- 04 / Studio promo ---------- */}
      <section className="section" id="studio">
        <SectionHead index="04" label="ArtPlugin Studio" note="Generative images & video" />
        <div className="studio-promo">
          <div className="studio-copy">
            <span className="studio-eyebrow">Also from ArtPlugin</span>
            <h2 className="h-display">An AI studio for images and video.</h2>
            <p className="lede">
              ArtPlugin Studio is our generative companion: compose scenes
              yourself, then render them with current image and video models —
              right from your browser or desktop.
            </p>
            <div className="suite-btns">
              <Link to="/studio" className="btn-ghost">See the Studio</Link>
              <Link to="/launch" className="btn-primary">Launch App</Link>
            </div>
          </div>
          <div className="studio-visual" aria-hidden="true">
            <div className="studio-mock">
              <div className="mock-bar"><i /><i /><i /></div>
              <div className="mock-line" style={{ width: '42%' }} />
              <div className="mock-canvas">Studio canvas</div>
              <div className="mock-line" style={{ width: '68%' }} />
              <div className="mock-line" style={{ width: '54%' }} />
            </div>
          </div>
        </div>
      </section>

      {/* ---------- 05 / Get started ---------- */}
      <section className="section" id="get-started">
        <SectionHead index="05" label="Get Started" note="Start with the suite" />
        <div className="cta-band">
          <h2 className="h-display">Start crafting.</h2>
          <p className="lede">
            Installers are published app by app — the Download page always
            shows exactly what is available today, with checksums you can verify.
          </p>
          <div className="suite-btns" style={{ justifyContent: 'center' }}>
            <Link to="/download" className="btn-primary">Go to Downloads</Link>
            <Link to="/apps" className="btn-ghost">Browse all apps</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
