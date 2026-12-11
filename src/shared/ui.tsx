import { useEffect, useState, type CSSProperties } from 'react';
import type { CatalogApp } from './catalog';

/** Sets document.title as "<page> — ArtPlugin" (or just ArtPlugin). */
export function usePageTitle(page?: string) {
  useEffect(() => {
    document.title = page ? `${page} — ArtPlugin` : 'ArtPlugin';
  }, [page]);
}

/** Original squircle app icon: signed DB image when present, else monogram tile. */
export function AppIcon({
  app,
  iconUrl,
  large = false,
}: {
  app: CatalogApp;
  iconUrl?: string | null;
  large?: boolean;
}) {
  return (
    <span
      className={'app-icon' + (large ? ' lg' : '')}
      style={{ background: app.iconStyle } as CSSProperties}
      aria-hidden="true"
    >
      {iconUrl ? (
        <img src={iconUrl} alt="" />
      ) : (
        <span>{app.glyph}</span>
      )}
    </span>
  );
}

/** Two-tone app name: Prefix (ink) + Plugin (accent) — only for names that
 *  genuinely end with "Plugin"; arbitrary names render in full. */
export function AppName({ app }: { app: CatalogApp }) {
  const styled =
    app.name.endsWith('Plugin') && app.prefix.length < app.name.length;
  return (
    <span className="card-name" style={{ '--acc': app.accent } as CSSProperties}>
      {styled ? (
        <>
          {app.prefix}
          <span className="name-suf">Plugin</span>
        </>
      ) : (
        app.name
      )}
    </span>
  );
}

/** Numbered editorial section header bar: "02 / THE LINEUP" + right note. */
export function SectionHead({
  index,
  label,
  note,
}: {
  index: string;
  label: string;
  note?: string;
}) {
  return (
    <div className="section-head">
      <span>
        {index} / {label}
      </span>
      {note && <span className="head-note">{note}</span>}
    </div>
  );
}

/** Working share bar: copy link (clipboard) + social intent links. */
export function ShareBar({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const url = typeof window !== 'undefined' ? window.location.href : '';
  const enc = encodeURIComponent;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard unavailable */
    }
  };
  return (
    <div className="share-bar" aria-label="Share this page">
      <span className="share-label">Share</span>
      <button type="button" onClick={copy} className={copied ? 'copied' : ''}>
        {copied ? 'Copied ✓' : 'Copy link'}
      </button>
      <a
        href={`https://x.com/intent/post?text=${enc(text)}&url=${enc(url)}`}
        target="_blank"
        rel="noreferrer"
      >
        X
      </a>
      <a
        href={`https://www.reddit.com/submit?url=${enc(url)}&title=${enc(text)}`}
        target="_blank"
        rel="noreferrer"
      >
        Reddit
      </a>
      <a
        href={`https://bsky.app/intent/compose?text=${enc(text + ' ' + url)}`}
        target="_blank"
        rel="noreferrer"
      >
        Bluesky
      </a>
      <a
        href={`https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}`}
        target="_blank"
        rel="noreferrer"
      >
        LinkedIn
      </a>
    </div>
  );
}

/** Number formatting like 01, 02 … 17 */
export const pad2 = (n: number) => String(n).padStart(2, '0');
