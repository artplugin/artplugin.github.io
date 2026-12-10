// Copy dist/index.html into each public route folder so GitHub Pages
// serves HTTP 200 (not the 404.html fallback status) for SPA sub-routes.
// Google cannot index 404 responses, so every public route needs a
// physical index.html. Asset URLs in the copied HTML are absolute (/assets/...),
// so copies work at any depth.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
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

for (const route of routes) {
  const dir = join(dist, route);
  mkdirSync(dir, { recursive: true });
  copyFileSync(src, join(dir, 'index.html'));
  console.log(`spa-route: ${route}/index.html`);
}
