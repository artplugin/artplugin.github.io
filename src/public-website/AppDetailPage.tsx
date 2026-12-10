import { useEffect, useState, type CSSProperties } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getAppDetail, getCatalog, type AppDetail, type AppWithAssets } from '../shared/data';
import { AppIcon, SectionHead, pad2, usePageTitle } from '../shared/ui';
import { trackDownload } from '../shared/analytics';
import { supabase } from '../shared/supabaseClient';

export default function AppDetailPage() {
  const { slug = '' } = useParams();
  const [detail, setDetail] = useState<AppDetail | null>(null);
  const [catalog, setCatalog] = useState<AppWithAssets[]>([]);
  usePageTitle(detail ? detail.name : 'App');
  useEffect(() => {
    let alive = true;
    Promise.all([getAppDetail(slug), getCatalog()]).then(([d, rows]) => {
      if (!alive) return;
      setDetail(d);
      setCatalog(rows);
    });
    return () => {
      alive = false;
    };
  }, [slug]);

  if (!detail) {
    return (
      <div className="page">
        <Link to="/apps" className="back-link">← All apps</Link>
        <div className="wrap">
          <div className="empty-panel">
            <strong>App not found</strong>
            This app does not exist in the ArtPlugin catalog. Browse the full
            lineup to find the right tool.
          </div>
        </div>
      </div>
    );
  }

  const idx = catalog.findIndex((a) => a.slug === slug);
  const family =
    idx >= 0 && catalog.length > 1
      ? Array.from(
          { length: Math.min(5, catalog.length - 1) },
          (_, i) => catalog[(idx + 1 + i) % catalog.length],
        )
      : [];
  const heroShot = detail.screenshots[0];

  return (
    <div className="page" style={{ '--acc': detail.accent } as CSSProperties}>
      <Link to="/apps" className="back-link">← All apps</Link>

      <div className="detail-hero">
        <span className="meta-line">
          {pad2(idx + 1)} / {detail.name}
        </span>
        <div className="detail-head-row" style={{ marginTop: '1rem' }}>
          <AppIcon app={detail} iconUrl={detail.iconUrl} large />
          <div>
            <h1 className="h-display">{detail.tagline}</h1>
            <p className="detail-meta">
              {detail.category} · {detail.status}
              {detail.versionLabel ? ` · Version ${detail.versionLabel}` : ''}
              {detail.price != null
                ? ` · $${Number.isInteger(detail.price) ? detail.price : detail.price.toFixed(2)}`
                : ''}
            </p>
          </div>
        </div>
        <p className="lede" style={{ marginTop: '1.2rem' }}>{detail.description}</p>
        <p className="detail-meta" style={{ marginTop: '1rem' }}>
          Planned for {detail.platforms.join(' · ')} · Free to start
        </p>
        <div className="suite-btns" style={{ marginTop: '1.4rem' }}>
          <Link to="/download" className="btn-primary">Get the Launcher</Link>
          {detail.webBuild && (
            <Link to="/launch" className="btn-ghost">Launch App</Link>
          )}
        </div>
      </div>

      <div
        className="shot-frame"
        style={
          heroShot
            ? undefined
            : {
                background: `linear-gradient(150deg, ${detail.accent}30, transparent 60%), var(--bg-sunken)`,
              }
        }
      >
        {heroShot ? (
          <img src={heroShot} alt={`${detail.name} screenshot`} />
        ) : (
          <>
            <span className="preview-fallback" aria-hidden="true">
              {detail.glyph}
            </span>
            <div className="shot-placeholder">
              <AppIcon app={detail} iconUrl={detail.iconUrl} large />
              <span>
                Preview imagery arrives
                <br />
                with the first public build
              </span>
            </div>
          </>
        )}
      </div>

      <section className="section" style={{ marginTop: '2rem' }}>
        <SectionHead index="02" label="Highlights" note={detail.category} />
        <div className="highlights-grid">
          {detail.features.map((f, i) => (
            <div key={i} className="highlight-card">
              <span className="h-num">{pad2(i + 1)}</span>
              <p>{f}</p>
            </div>
          ))}
        </div>
      </section>

      {detail.screenshots.length > 1 && (
        <section className="section">
          <SectionHead index="03" label="Screenshots" note={`${detail.name} in action`} />
          <div className="gallery-grid">
            {detail.screenshots.slice(1, 4).map((src, i) => (
              <figure key={i}>
                <img src={src} alt={`${detail.name} screenshot ${i + 2}`} loading="lazy" />
              </figure>
            ))}
          </div>
        </section>
      )}

      <section className="section">
        <SectionHead index="04" label="Get it" note="Downloads" />
        <div className="dl-panel">
          <div className="dl-col">
            <h2 style={{ fontSize: '1.5rem' }}>Get {detail.name} with the Launcher.</h2>
            <p className="lede" style={{ fontSize: '0.98rem' }}>
              The ArtPlugin Launcher installs every app and keeps them all up
              to date. One download, every tool, zero fuss.
            </p>
            <Link to="/download" className="btn-primary">Get the Launcher</Link>
            <p className="suite-note">
              The launcher installer is published on the Download page as soon
              as the first build ships.
            </p>
          </div>
          <div className="dl-col">
            <h2 style={{ fontSize: '1.5rem' }}>Just {detail.name}?</h2>
            {detail.downloads.length > 0 ? (
              <>
                {detail.downloads.map((d, i) => (
                  <div className="dl-row" key={i}>
                    <div>
                      <span className="dl-label">{d.label}</span>
                      <div className="dl-file">
                        {d.fileName}
                        {d.sizeMb ? ` · ${d.sizeMb} MB` : ''}
                      </div>
                    </div>
                    {d.url ? (
                      <a
                        className="dl-btn"
                        href={d.url}
                        onClick={async (e) => {
                          if (d.external || !supabase || !d.url) {
                            void trackDownload(detail.slug, d.label, d.fileName, detail.versionLabel);
                            return;
                          }
                          // Server-minted download (download-token Edge
                          // Function): rate-limited + recorded server-side.
                          // Falls back to the direct signed URL when the
                          // function is not deployed yet.
                          e.preventDefault();
                          try {
                            const platform = d.label.split('·')[0]?.trim().toLowerCase() || undefined;
                            const { data, error } = await supabase.functions.invoke('download-token', {
                              body: { slug: detail.slug, platform },
                            });
                            const url = (data as { url?: string } | null)?.url;
                            if (!error && url) {
                              window.open(url, '_blank');
                              return;
                            }
                          } catch {
                            /* fall through to direct download below */
                          }
                          void trackDownload(detail.slug, d.label, d.fileName, detail.versionLabel);
                          window.location.href = d.url;
                        }}
                        {...(d.external
                          ? { target: '_blank', rel: 'noreferrer' }
                          : { download: d.fileName })}
                      >
                        Download
                      </a>
                    ) : (
                      <span className="dl-file">Preparing…</span>
                    )}
                  </div>
                ))}
                {detail.versionLabel && (
                  <p className="suite-note">Version {detail.versionLabel}</p>
                )}
              </>
            ) : (
              <div className="empty-panel" style={{ width: '100%' }}>
                <strong>Standalone installers not published yet</strong>
                {detail.name} is {detail.status.toLowerCase()}. When a build
                is ready, per-platform downloads with checksums will appear
                right here.
              </div>
            )}
            {detail.webBuild && (
              <>
                <h3 style={{ fontSize: '1.15rem' }}>Run it today, in your browser.</h3>
                <p className="suite-note">
                  A web build is planned for {detail.name} — it will appear
                  here and on the Launch page when published.
                </p>
                <Link to="/launch" className="btn-ghost">Launch App</Link>
              </>
            )}
          </div>
        </div>
      </section>

      {family.length > 0 && (
      <section className="section">
        <SectionHead index="05" label="More from the family" note="Keep exploring" />
        <div className="family-grid">
          {family.map((f) => (
            <Link key={f.slug} to={`/apps/${f.slug}`} className="family-card">
              <AppIcon app={f} />
              <span className="f-name">{f.name}</span>
              <span className="f-cat">{f.category}</span>
            </Link>
          ))}
        </div>
      </section>
      )}
    </div>
  );
}
