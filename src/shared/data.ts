import { APPS, type CatalogApp } from './catalog';
import { supabase, signedUrl, isSupabaseConfigured } from './supabaseClient';
import { getLocalSettings, loadAdminState } from '../admin-panel/adminStore';
import type { FaqItem, NewsPost, Tutorial } from './content';

// Data layer: Supabase when configured, static catalog otherwise.
// The public site only ever reads PUBLISHED apps (enforced by RLS too).
// Every function degrades to the static catalog on any error so the site
// always renders complete, honest content.

export interface AppWithAssets extends CatalogApp {
  iconUrl: string | null;
  screenshots: string[]; // signed urls
}

export interface DownloadFile {
  label: string;
  fileName: string;
  url: string | null; // signed url or external url
  external: boolean;
  sizeMb: number | null;
}

export interface AppDetail extends AppWithAssets {
  downloads: DownloadFile[];
  versionLabel: string | null;
}

const FALLBACK_DETAIL = (app: CatalogApp): AppDetail => ({
  ...app,
  iconUrl: null,
  screenshots: [],
  downloads: [],
  versionLabel: null,
});

// Defensive mapping for optional DB-driven fields (added by the Phase-C
// migration later). Until those columns exist every value falls back to
// the static catalog, so this code is safe to ship today.
const asNum = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null;
const asHex = (v: unknown): string | null =>
  typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v : null;
const asStrArray = (v: unknown): string[] | null =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : null;
const asStatus = (v: unknown, fallback: CatalogApp['status']) =>
  v === 'Early alpha' || v === 'In development' ? v : fallback;


/** Published catalog merged over the static catalog (by slug). */
export async function getCatalog(): Promise<AppWithAssets[]> {
  if (!supabase) {
    // Local admin mode: published drafts from the Admin Panel drive the site.
    const local = loadAdminState();
    if (local) {
      return Object.values(local.apps)
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .filter((a) => a.publishState === 'published')
        .map((a) => ({
          slug: a.slug,
          name: a.name,
          prefix: a.name.replace(/Plugin$/, '') || a.name,
          category: a.category,
          tagline: a.tagline,
          description: a.description,
          features: a.features,
          accent: a.accent,
          glyph: a.glyph,
          status: a.status,
          platforms: a.platforms,
          webBuild: a.webBuild,
          price: a.price,
          isFeatured: a.isFeatured,
          iconStyle: `linear-gradient(140deg, ${a.accent}, ${a.accent}99)`,
          iconUrl: a.iconDataUrl,
          screenshots: a.screenshots,
        }));
    }
    return APPS.map((a) => ({ ...a, iconUrl: null, screenshots: [] }));
  }
  try {
    const [appsRes, catsRes] = await Promise.all([
      supabase
        .from('applications')
        .select('*')
        .eq('is_published', true)
        .order('sort_order', { ascending: true }),
      supabase.from('categories').select('id,name'),
    ]);
    if (appsRes.error || !appsRes.data) return [];
    const catName = new Map(
      ((catsRes.data ?? []) as Record<string, unknown>[]).map((c) => [
        String(c.id),
        String(c.name ?? 'General'),
      ]),
    );
    const out: AppWithAssets[] = [];
    for (const row of appsRes.data as Record<string, unknown>[]) {
      const name = String(row.name ?? '');
      const accent = asHex(row.accent_color) ?? '#2D81FF';
      out.push({
        slug: String(row.slug ?? ''),
        name,
        prefix: name.replace(/Plugin$/, '') || name,
        category: catName.get(String(row.category_id ?? '')) ?? 'General',
        tagline: String(row.tagline ?? ''),
        description: String(row.description ?? ''),
        features: asStrArray(row.features) ?? [],
        accent,
        glyph:
          typeof row.glyph === 'string' && row.glyph
            ? row.glyph
            : name.replace(/[^A-Za-z]/g, '').slice(0, 2) || 'Ap',
        status: asStatus(row.status, 'In development'),
        platforms: asStrArray(row.platforms) ?? [],
        webBuild: Boolean(row.web_build),
        price: asNum(row.price),
        isFeatured: Boolean(row.is_featured),
        iconStyle: `linear-gradient(140deg, ${accent}, ${accent}99)`,
        iconUrl: await signedUrl('app-icons', row.icon_path as string | null),
        screenshots: [],
      });
    }
    return out;
  } catch {
    return [];
  }
}

/** Full detail for one app: screenshots (signed) + published downloads. */
export async function getAppDetail(slug: string): Promise<AppDetail | null> {
  const base = APPS.find((a) => a.slug === slug);
  if (!supabase) {
    // Local admin mode: detail built entirely from the per-app draft, so
    // admin-added apps (not in any static list) work. Unpublished drafts
    // are NOT public — direct URLs return null like the DB path does.
    const local = loadAdminState();
    const draft = local?.apps[slug];
    if (!draft) return base ? FALLBACK_DETAIL(base) : null;
    if (draft.publishState !== 'published') return null;
    return {
      slug: draft.slug,
      name: draft.name,
      prefix: draft.name.replace(/Plugin$/, '') || draft.name,
      category: draft.category,
      tagline: draft.tagline,
      description: draft.description,
      features: draft.features,
      accent: draft.accent,
      glyph: draft.glyph,
      status: draft.status,
      platforms: draft.platforms,
      webBuild: draft.webBuild,
      price: draft.price,
      isFeatured: draft.isFeatured,
      iconStyle: `linear-gradient(140deg, ${draft.accent}, ${draft.accent}99)`,
      iconUrl: draft.iconDataUrl,
      screenshots: draft.screenshots,
      downloads: draft.downloads
        .filter((d) => d.source === 'external-url' && d.externalUrl)
        .map((d) => ({
          label: d.platform,
          fileName: d.fileName,
          url: d.externalUrl,
          external: true,
          sizeMb: d.sizeMb,
        })),
      versionLabel: draft.version || null,
    };
  }
  try {
    const { data: appRow, error } = await supabase
      .from('applications')
      .select('*')
      .eq('slug', slug)
      .eq('is_published', true)
      .maybeSingle();
    if (error || !appRow) return null;
    const row = appRow as Record<string, unknown>;
    const appId = row.id as string;
    const name = String(row.name ?? '');
    const accent = asHex(row.accent_color) ?? '#2D81FF';

    const [catRes, shotsRes, verRes] = await Promise.all([
      supabase
        .from('categories')
        .select('name')
        .eq('id', String(row.category_id ?? ''))
        .maybeSingle(),
      supabase
        .from('app_screenshots')
        .select('storage_path')
        .eq('application_id', appId)
        .order('sort_order', { ascending: true }),
      supabase
        .from('app_versions')
        .select('id,version')
        .eq('application_id', appId)
        .eq('is_published', true)
        .eq('is_latest', true)
        .maybeSingle(),
    ]);

    const screenshots: string[] = [];
    for (const s of (shotsRes.data ?? []) as Record<string, unknown>[]) {
      const u = await signedUrl('app-screenshots', s.storage_path as string);
      if (u) screenshots.push(u);
    }

    const downloads: DownloadFile[] = [];
    let versionLabel: string | null = null;
    const ver = verRes.data as Record<string, unknown> | null;
    if (ver?.id) {
      versionLabel = (ver.version as string) ?? null;
      const { data: files } = await supabase
        .from('app_files')
        .select('*')
        .eq('version_id', ver.id as string)
        .order('sort_order', { ascending: true });
      for (const f of (files ?? []) as Record<string, unknown>[]) {
        const storagePath = f.storage_path as string | null;
        const externalUrl = f.external_url as string | null;
        const fileName =
          (f.file_name as string) ||
          (storagePath ? storagePath.split('/').pop() ?? 'download' : 'download');
        downloads.push({
          label:
            (f.platform as string) ||
            fileName.split('.').pop()?.toUpperCase() ||
            'Download',
          fileName,
          url: storagePath
            ? await signedUrl('app-installers', storagePath)
            : externalUrl,
          external: !storagePath,
          sizeMb:
            typeof f.file_size === 'number'
              ? Math.round((f.file_size as number) / 1048576)
              : null,
        });
      }
    }

    return {
      slug: String(row.slug ?? slug),
      name,
      prefix: name.replace(/Plugin$/, '') || name,
      category: String((catRes.data as Record<string, unknown> | null)?.name ?? 'General'),
      tagline: String(row.tagline ?? ''),
      description: String(row.description ?? ''),
      features: asStrArray(row.features) ?? [],
      accent,
      glyph:
        typeof row.glyph === 'string' && row.glyph
          ? row.glyph
          : name.replace(/[^A-Za-z]/g, '').slice(0, 2) || 'Ap',
      status: asStatus(row.status, 'In development'),
      platforms: asStrArray(row.platforms) ?? [],
      webBuild: Boolean(row.web_build),
      price: asNum(row.price),
      isFeatured: Boolean(row.is_featured),
      iconStyle: `linear-gradient(140deg, ${accent}, ${accent}99)`,
      iconUrl: await signedUrl('app-icons', row.icon_path as string | null),
      screenshots,
      downloads,
      versionLabel,
    };
  } catch {
    return null;
  }
}

// ---------- Auth helpers (admin-only; there is no public sign-up) ----------

export async function signIn(email: string, password: string) {
  if (!supabase) throw new Error('Supabase is not configured yet.');
  return supabase.auth.signInWithPassword({ email, password });
}

export async function signOut() {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function currentUserEmail(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data.user?.email ?? null;
}

/** True when the signed-in user's profile role is 'admin' (RLS-safe read). */
export async function isCurrentUserAdmin(): Promise<boolean> {
  if (!supabase) return false;
  const { data: userData } = await supabase.auth.getUser();
  const uid = userData.user?.id;
  if (!uid) return false;
  const { data } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', uid)
    .maybeSingle();
  return (data as Record<string, unknown> | null)?.role === 'admin';
}

/** Admin: set an application's published state (admin-only via RLS). */
export async function setAppPublished(slug: string, published: boolean) {
  if (!supabase) throw new Error('Supabase is not configured yet.');
  const { error } = await supabase
    .from('applications')
    .update({ is_published: published })
    .eq('slug', slug);
  if (error) throw error;
}

export interface SiteSettings {
  accentColor: string | null;
  homepageCount: number; // featured lineup size on the homepage
}

/**
 * Website settings from site_settings (Phase-C columns accent_color /
 * homepage_app_count). Defaults until those columns exist: no accent
 * override, show every published app in the lineup.
 */
export async function getSiteSettings(): Promise<SiteSettings> {
  const fallback: SiteSettings = { accentColor: null, homepageCount: 17 };
  if (!supabase) return getLocalSettings() ?? fallback;
  try {
    const { data, error } = await supabase
      .from('site_settings')
      .select('*')
      .eq('id', 1)
      .maybeSingle();
    if (error || !data) return fallback;
    const row = data as Record<string, unknown>;
    const count = asNum(row.homepage_app_count);
    return {
      accentColor: asHex(row.accent_color),
      homepageCount:
        count !== null && count >= 1 && count <= 100000 ? Math.floor(count) : 17,
    };
  } catch {
    return fallback;
  }
}

// ---------- DB content (Supabase mode; null => caller falls back) ----------

export async function getTutorialsDb(): Promise<Tutorial[] | null> {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase
      .from('tutorials')
      .select('*')
      .order('sort_order', { ascending: true });
    if (error || !data) return null;
    return (data as Record<string, unknown>[]).map((r) => ({
      slug: String(r.slug ?? ''),
      title: String(r.title ?? ''),
      level: String(r.level ?? 'Beginner'),
      minutes: typeof r.minutes === 'number' ? r.minutes : 5,
      summary: String(r.summary ?? ''),
      body: Array.isArray(r.body) ? (r.body as string[]) : [],
    }));
  } catch {
    return null;
  }
}

export async function getNewsDb(): Promise<NewsPost[] | null> {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase
      .from('news_posts')
      .select('*')
      .order('sort_order', { ascending: true });
    if (error || !data) return null;
    return (data as Record<string, unknown>[]).map((r) => ({
      slug: String(r.slug ?? ''),
      title: String(r.title ?? ''),
      date: String(r.date_label ?? ''),
      summary: String(r.summary ?? ''),
      body: Array.isArray(r.body) ? (r.body as string[]) : [],
    }));
  } catch {
    return null;
  }
}

export async function getFaqDb(): Promise<{ topic: string; items: FaqItem[] }[] | null> {
  if (!supabase) return null;
  try {
    const [groupsRes, itemsRes] = await Promise.all([
      supabase.from('faq_groups').select('*').order('sort_order', { ascending: true }),
      supabase.from('faq_items').select('*').order('sort_order', { ascending: true }),
    ]);
    if (groupsRes.error || !groupsRes.data) return null;
    const items = (itemsRes.data ?? []) as Record<string, unknown>[];
    return (groupsRes.data as Record<string, unknown>[]).map((g) => ({
      topic: String(g.topic ?? ''),
      items: items
        .filter((i) => String(i.group_id) === String(g.id))
        .map((i) => ({
          question: String(i.question ?? ''),
          answer: String(i.answer ?? ''),
        })),
    }));
  } catch {
    return null;
  }
}

/** Public-login master switch from site_settings (migration 0003). */
export async function getLoginEnabled(): Promise<boolean> {
  if (!supabase) return false;
  try {
    const { data } = await supabase
      .from('site_settings')
      .select('login_enabled')
      .eq('id', 1)
      .maybeSingle();
    return Boolean((data as Record<string, unknown> | null)?.login_enabled);
  } catch {
    return false;
  }
}

export { isSupabaseConfigured };
