import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getCatalog, type AppWithAssets } from '../shared/data';
import { AppIcon, SectionHead, pad2, usePageTitle } from '../shared/ui';

export default function DownloadPage() {
  usePageTitle('Download');
  const [apps, setApps] = useState<AppWithAssets[]>([]);
  useEffect(() => {
    let alive = true;
    getCatalog().then((rows) => {
      if (alive) setApps(rows);
    });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="page">
      <div className="content-head">
        <span className="meta-line">01 / Download</span>
        <h1 className="h-display">Download ArtPlugin.</h1>
        <p className="lede">
          One launcher installs all your apps and keeps them up to date.
          Every app also gets standalone installers on its own page. Builds
          are published app by app — this page always shows the honest state.
        </p>
      </div>

      <section className="section">
        <SectionHead index="02" label="ArtPlugin Launcher" note="All apps, one installer" />
        <div className="wrap">
          <div className="empty-panel">
            <strong>Launcher download — not published yet</strong>
            The first launcher build is in preparation. When it ships, the
            Windows, macOS and Linux installers (with SHA-256 checksums) will
            appear here. No fake buttons in the meantime.
          </div>
        </div>
      </section>

      <section className="section">
        <SectionHead index="03" label="ArtPlugin Studio" note="Generative images & video" />
        <div className="wrap" style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
          {['Windows', 'macOS', 'Linux'].map((os) => (
            <div className="dl-row" key={os}>
              <div>
                <span className="dl-label">{os}</span>
                <div className="dl-file">ArtPlugin Studio installer</div>
              </div>
              <span className="dl-file">Not published yet</span>
            </div>
          ))}
          <p className="suite-note" style={{ marginTop: '0.8rem' }}>
            Prefer the browser? <Link to="/launch" style={{ textDecoration: 'underline' }}>Launch the web app</Link> instead.
          </p>
        </div>
      </section>

      <section className="section">
        <SectionHead index="04" label="Individual Apps" note="Standalone installers, app by app" />
        <div>
          {apps.length === 0 && (
            <div className="wrap">
              <div className="empty-panel">
                <strong>No applications available yet.</strong>
                Standalone installers appear here once applications are
                added and published in the Admin Panel.
              </div>
            </div>
          )}
          {apps.map((app, i) => {
            return (
              <div className="admin-row" key={app.slug}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.9rem' }}>
                  <AppIcon app={app} iconUrl={app.iconUrl} />
                  <span>
                    <span className="a-name">{app.name}</span>
                    <span className="a-cat" style={{ display: 'block' }}>
                      {pad2(i + 1)} · {app.category} · {app.status}
                    </span>
                  </span>
                </span>
                <Link to={`/apps/${app.slug}`} className="btn-ghost" style={{ padding: '0.55rem 1rem' }}>
                  View downloads
                </Link>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
