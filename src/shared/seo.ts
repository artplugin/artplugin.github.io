/* Per-route SEO for the ArtPlugin SPA.
   Updates document title, meta description, robots directive and the
   canonical URL on every client-side navigation. Canonical origin is the
   live GitHub Pages domain until a custom domain is registered/connected. */

export const SITE_ORIGIN = 'https://artplugin.github.io';

const DEFAULT_TITLE =
  'ArtPlugin — Professional Creative Software Suite | Official Website';
const DEFAULT_DESCRIPTION =
  'ArtPlugin is the official home of professional creative software — photo, video, audio, vector, effect, motion and design applications for people, and the AI agents working beside them. Create Beyond Limits.';

interface SeoEntry {
  title: string;
  description: string;
  noindex?: boolean;
}

const ROUTES: Record<string, SeoEntry> = {
  '/': { title: DEFAULT_TITLE, description: DEFAULT_DESCRIPTION },
  '/apps': {
    title: 'Apps — ArtPlugin',
    description:
      'Browse professional ArtPlugin creative applications for photo, video, audio, vector, effects, motion and design.',
  },
  '/studio': {
    title: 'Studio — ArtPlugin',
    description:
      'ArtPlugin Studio — one ecosystem of professional creative applications designed to work together.',
  },
  '/pricing': {
    title: 'Pricing — ArtPlugin',
    description:
      'ArtPlugin pricing — free to start, with paid plans as more applications launch.',
  },
  '/download': {
    title: 'Download — ArtPlugin',
    description:
      'Download ArtPlugin applications and the launcher for Windows, macOS, Linux and the web.',
  },
  '/support': {
    title: 'Support — ArtPlugin',
    description:
      'Get help with ArtPlugin applications — support resources, contact and community.',
  },
  '/tutorials': {
    title: 'Tutorials — ArtPlugin',
    description:
      'Learn ArtPlugin with guided tutorials for photo, video, audio, vector and motion creative workflows.',
  },
  '/news': {
    title: 'News — ArtPlugin',
    description:
      'ArtPlugin news — releases, announcements and updates from the ArtPlugin team.',
  },
  '/faq': {
    title: 'FAQ — ArtPlugin',
    description:
      'Answers to frequently asked questions about ArtPlugin applications, downloads and licensing.',
  },
  '/press-kit': {
    title: 'Press Kit — ArtPlugin',
    description:
      'ArtPlugin press kit — brand assets, facts and media resources about ArtPlugin.',
  },
  '/launch': {
    title: 'Launch — ArtPlugin',
    description:
      'Launch ArtPlugin — download the launcher and open the full creative suite.',
  },
  '/admin': {
    title: 'Admin — ArtPlugin',
    description: 'ArtPlugin administration.',
    noindex: true,
  },
};

const PREFIXES: Array<[string, SeoEntry]> = [
  [
    '/apps/',
    {
      title: 'App — ArtPlugin',
      description:
        'Details, screenshots and downloads for this ArtPlugin application.',
    },
  ],
  [
    '/tutorials/',
    {
      title: 'Tutorial — ArtPlugin',
      description: 'Step-by-step ArtPlugin tutorial.',
    },
  ],
  [
    '/news/',
    {
      title: 'News — ArtPlugin',
      description: 'ArtPlugin announcement and release news.',
    },
  ],
];

const NOT_FOUND: SeoEntry = {
  title: 'Page Not Found — ArtPlugin',
  description: DEFAULT_DESCRIPTION,
  noindex: true,
};

function ensureMeta(selector: string, attrs: Record<string, string>): HTMLMetaElement {
  let el = document.head.querySelector(selector) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    document.head.appendChild(el);
  }
  return el;
}

export function applySeo(pathname: string): void {
  // GitHub Pages serves SPA sub-routes at trailing-slash URLs (/pricing/);
  // normalize so exact ROUTES keys match regardless of the trailing slash.
  const key =
    pathname.length > 1 && pathname.endsWith('/')
      ? pathname.slice(0, -1)
      : pathname;
  const entry =
    ROUTES[key] ??
    PREFIXES.find(([prefix]) => key.startsWith(prefix))?.[1] ??
    NOT_FOUND;

  document.title = entry.title;

  const description = ensureMeta('meta[name="description"]', {
    name: 'description',
  });
  description.setAttribute('content', entry.description);

  const robots = ensureMeta('meta[name="robots"]', { name: 'robots' });
  robots.setAttribute(
    'content',
    entry.noindex ? 'noindex, follow' : 'index, follow',
  );

  let canonical = document.head.querySelector(
    'link[rel="canonical"]',
  ) as HTMLLinkElement | null;
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.setAttribute('rel', 'canonical');
    document.head.appendChild(canonical);
  }
  canonical.href = SITE_ORIGIN + (key === '/' ? '/' : `${key}/`);
}
