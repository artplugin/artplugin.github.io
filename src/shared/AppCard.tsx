import { Link } from 'react-router-dom';
import type { CSSProperties } from 'react';
import type { CatalogApp } from './catalog';
import { AppIcon, pad2 } from './ui';

/** Flat lineup card (ArtCraft-style): whole card links to the app page. */
export default function AppCard({
  app,
  index,
  iconUrl,
}: {
  app: CatalogApp;
  index: number;
  iconUrl?: string | null;
}) {
  // Two-tone name only when the app name genuinely ends with "Plugin";
  // arbitrary admin-added names render in full (never append "Plugin").
  const styledName =
    app.name.endsWith('Plugin') && app.prefix.length < app.name.length;
  return (
    <Link
      to={`/apps/${app.slug}`}
      className="app-card"
      style={{ '--acc': app.accent } as CSSProperties}
      aria-label={`Explore ${app.name}`}
    >
      <div className="card-top">
        <span className="num-sq" style={{ background: app.accent }}>
          {pad2(index + 1)}
        </span>
        <span className="card-cat">{app.category}</span>
      </div>
      <div
        className="card-preview"
        style={{
          background: `linear-gradient(150deg, ${app.accent}26, transparent 65%), var(--bg-sunken)`,
        }}
      >
        <span className="preview-fallback" aria-hidden="true">
          {app.glyph}
        </span>
        <AppIcon app={app} iconUrl={iconUrl} />
      </div>
      <div className="card-body">
        <span className="card-name">
          {styledName ? (
            <>
              {app.prefix}
              <span className="name-suf">Plugin</span>
            </>
          ) : (
            app.name
          )}
        </span>
        <p className="card-tag">{app.tagline}</p>
        <span className="badges">
          <span className="badge badge-status">{app.status}</span>
          {app.platforms.map((p) => (
            <span key={p} className="badge">
              {p}
            </span>
          ))}
          {app.price != null && (
            <span className="badge">
              ${Number.isInteger(app.price) ? app.price : app.price.toFixed(2)}
            </span>
          )}
        </span>
        <span className="explore-link">Explore {app.name} ↗</span>
      </div>
    </Link>
  );
}
