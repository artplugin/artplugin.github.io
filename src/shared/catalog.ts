// ArtPlugin app catalog — single source of truth for the public website.
// When Supabase is connected (env configured), published rows from the
// `applications` table replace these entries (matched by slug); until then
// this static catalog drives every page so the site is fully functional.

export type AppStatus = 'Early alpha' | 'In development';

export interface CatalogApp {
  slug: string;
  name: string; // e.g. MyApp (whatever the admin names it)
  prefix: string; // word before "Plugin", rendered in ink
  category: string;
  tagline: string;
  description: string;
  features: string[]; // 6 highlights
  accent: string; // per-app accent color
  glyph: string; // 2-letter monogram inside the squircle icon
  status: AppStatus;
  platforms: string[]; // target platforms (apps are in development)
  webBuild: boolean;
  price?: number | null; // display-only, set via Admin Panel later (Phase C/D)
  isFeatured?: boolean; // homepage lineup selection (Admin Panel later)
  iconStyle: string; // css gradient used by the fallback icon tile
}

// No predefined applications. The catalog starts EMPTY by design:
// applications appear only when the site owner adds and publishes
// them in the Admin Panel (no fixed count, no demo/seed apps).
export const APPS: CatalogApp[] = [];

export const appBySlug = (slug: string) =>
  APPS.find((a) => a.slug === slug);
