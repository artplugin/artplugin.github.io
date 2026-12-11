// Copy dist/index.html into each public route folder so GitHub Pages
// serves HTTP 200 (not the 404.html fallback status) for SPA sub-routes.
// Google cannot index 404 responses, so every public route needs a
// physical index.html. Asset URLs in the copied HTML are absolute (/assets/...),
// so copies work at any depth.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const src = join(dist, 'index.html');

if (!existsSync(src)) {
  console.error('dist/index.html missing - run vite build first');
  process.exit(1);
}

const routes = [
  'apps',
  'pricing',
  'tutorials',
  'news',
  'faq',
  'support',
  'press-kit',
  'launch',
  'studio',
  'download',
];

function shell(routePath) {
  const dir = join(dist, routePath);
  mkdirSync(dir, { recursive: true });
  copyFileSync(src, join(dir, 'index.html'));
  console.log(`spa-route: ${routePath}/index.html`);
}

for (const route of routes) shell(route);

// ---- dynamic detail slugs -------------------------------------------------
// Slugs for /apps/:slug, /tutorials/:slug, /news/:slug come from Supabase
// at build time (anon/publishable key via VITE_SUPABASE_* env — the same
// values shipped in the JS bundle). Static fallbacks cover tutorials/news
// if the fetch is unavailable. Detail URLs are appended to dist/sitemap.xml.
function envValue(name) {
  if (process.env[name]) return process.env[name];
  for (const f of ['.env.local', '.env']) {
    try {
      const text = readFileSync(join(root, f), 'utf8');
      const m = text.match(new RegExp(`^${name}=(.+)$`, 'm'));
      if (m) return m[1].trim().replace(/^["']|["']$/g, '');
    } catch {
      /* ignore */
    }
  }
  return undefined;
}

async function fetchSlugs(table, query) {
  const url = envValue('VITE_SUPABASE_URL');
  const key = envValue('VITE_SUPABASE_ANON_KEY');
  if (!url || !key) return null;
  try {
    const res = await fetch(`${url.replace(/\/$/, '')}/rest/v1/${table}?${query}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    });
    if (!res.ok) return null;
    const rows = await res.json();
    const slugs = (Array.isArray(rows) ? rows : [])
      .map((r) => String(r.slug ?? '').trim())
      .filter((s) => /^[a-z0-9][a-z0-9-]*$/.test(s));
    return slugs.length ? slugs : null;
  } catch {
    return null;
  }
}

// No static fallbacks: tutorials/news detail pages are generated only when
// real content exists in Supabase (published DB rows). Fallback slugs for
// never-published content created soft-404 pages, so they stay out of the
// sitemap until an editor publishes them.
const FALLBACK = {
  tutorials: [],
  news: [],
};

const detailSources = [
  ['apps', await fetchSlugs('applications', 'select=slug&is_published=eq.true'), []],
  ['tutorials', await fetchSlugs('tutorials', 'select=slug'), FALLBACK.tutorials],
  ['news', await fetchSlugs('news_posts', 'select=slug'), FALLBACK.news],
];

const detailUrls = [];
for (const [section, fetched, fallback] of detailSources) {
  const slugs = [...new Set(fetched ?? fallback)];
  for (const slug of slugs) {
    shell(`${section}/${slug}`);
    detailUrls.push(`https://artplugin.github.io/${section}/${slug}/`);
  }
  console.log(
    `spa-detail: ${section} -> ${slugs.length} slug(s) (${fetched ? 'supabase' : 'fallback'})`,
  );
}

// Append detail URLs to the built sitemap (dedupe against existing locs).
const sitemapPath = join(dist, 'sitemap.xml');
if (existsSync(sitemapPath) && detailUrls.length) {
  let xml = readFileSync(sitemapPath, 'utf8');
  const today = new Date().toISOString().slice(0, 10);
  const fresh = detailUrls.filter((u) => !xml.includes(`<loc>${u}</loc>`));
  if (fresh.length) {
    const entries = fresh
      .map(
        (u) =>
          `  <url>\n    <loc>${u}</loc>\n    <lastmod>${today}</lastmod>\n  </url>`,
      )
      .join('\n');
    xml = xml.replace('</urlset>', `${entries}\n</urlset>`);
    writeFileSync(sitemapPath, xml);
    console.log(`sitemap: +${fresh.length} detail url(s)`);
  }
}
