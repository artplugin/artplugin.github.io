import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getCatalog, type AppWithAssets } from '../shared/data';
import AppCard from '../shared/AppCard';
import { usePageTitle } from '../shared/ui';

export default function AppsPage() {
  usePageTitle('Apps');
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
        <span className="meta-line">01 / Crafting Apps</span>
        <h1 className="h-display">All apps. One ecosystem.</h1>
        <p className="lede">
          Every ArtPlugin application is a complete tool on its own — and they
          all share files, habits and one calm design language. Pick a craft
          to explore its page, highlights and downloads.
        </p>
        <div className="suite-btns">
          <Link to="/download" className="btn-primary">Get the Launcher</Link>
          <Link to="/studio" className="btn-ghost">ArtPlugin Studio</Link>
        </div>
      </div>
      {apps.length === 0 ? (
        <div className="wrap">
          <div className="empty-panel">
            <strong>No applications available yet.</strong>
            Applications appear here once they are added and published in
            the Admin Panel.
          </div>
        </div>
      ) : (
        <div className="lineup-grid">
          {apps.map((app, i) => (
            <AppCard key={app.slug} app={app} index={i} iconUrl={app.iconUrl} />
          ))}
        </div>
      )}
      <div className="cta-band">
        <h2 className="h-display">Not sure where to start?</h2>
        <p className="lede">
          Start with the app for the work in front of you. They all open each
          other’s files, so you will never hit a wall between tools.
        </p>
        <div className="suite-btns" style={{ justifyContent: 'center' }}>
          <Link to="/tutorials" className="btn-ghost">Read the tutorials</Link>
          <Link to="/pricing" className="btn-primary">See pricing</Link>
        </div>
      </div>
    </div>
  );
}
