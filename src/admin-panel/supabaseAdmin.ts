// Supabase-backed admin operations. Used ONLY when the frontend is
// configured with a real Supabase project (VITE_SUPABASE_URL + anon key).
// The service-role key is never touched here — every call runs as the
// signed-in admin through RLS. Database is the source of truth in this
// mode; the local store is only the editor's working copy in the tab.

import { supabase, signedUrl } from '../shared/supabaseClient';
import type {
  AdminState,
  AdminUser,
  AppDownload,
  AppDraft,
  PublishState,
} from './adminStore';

// Installer File objects picked in the editor live here until Save uploads
// them to Storage (metadata alone can never become a fake download link).
const pendingFiles = new Map<string, File>();
export function registerPendingFile(id: string, file: File) {
  pendingFiles.set(id, file);
}
function takePendingFile(id: string): File | null {
  const f = pendingFiles.get(id) ?? null;
  pendingFiles.delete(id);
  return f;
}

const slugify = (t: string) =>
  t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'general';

function extFromDataUrl(dataUrl: string): string {
  const mime = dataUrl.slice(5, dataUrl.indexOf(';'));
  if (mime.includes('png')) return 'png';
  if (mime.includes('webp')) return 'webp';
  return 'jpg';
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [head, b64] = dataUrl.split(',');
  const mime = head.slice(5, head.indexOf(';')) || 'application/octet-stream';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

type Row = Record<string, unknown>;
const str = (v: unknown, fallback = '') =>
  typeof v === 'string' ? v : fallback;
const numOrNull = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null;
const strArr = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
const asPublishState = (v: unknown, published: boolean): PublishState =>
  v === 'published' || v === 'draft' || v === 'hidden'
    ? v
    : published
      ? 'published'
      : 'draft';

// ---------------------------------------------------------------------------
// Load the whole workspace from the database (editor working copy).
// ---------------------------------------------------------------------------
export async function fetchDbState(): Promise<AdminState> {
  if (!supabase) throw new Error('Supabase is not configured yet.');
  const [appsRes, catsRes, shotsRes, versRes, filesRes, settingsRes, tutRes, newsRes, fgRes, fiRes, usersRes] =
    await Promise.all([
      supabase.from('applications').select('*').order('sort_order', { ascending: true }),
      supabase.from('categories').select('*'),
      supabase.from('app_screenshots').select('*').order('sort_order', { ascending: true }),
      supabase.from('app_versions').select('*'),
      supabase.from('app_files').select('*').order('sort_order', { ascending: true }),
      supabase.from('site_settings').select('*').eq('id', 1).maybeSingle(),
      supabase.from('tutorials').select('*').order('sort_order', { ascending: true }),
      supabase.from('news_posts').select('*').order('sort_order', { ascending: true }),
      supabase.from('faq_groups').select('*').order('sort_order', { ascending: true }),
      supabase.from('faq_items').select('*').order('sort_order', { ascending: true }),
      supabase.from('profiles').select('*').order('created_at', { ascending: true }),
    ]);
  if (appsRes.error) throw new Error(`Load failed: ${appsRes.error.message}`);

  const catName = new Map(
    ((catsRes.data ?? []) as Row[]).map((c) => [String(c.id), str(c.name, 'General')]),
  );
  const shotsByApp = new Map<string, Row[]>();
  for (const s of (shotsRes.data ?? []) as Row[]) {
    const k = String(s.application_id);
    shotsByApp.set(k, [...(shotsByApp.get(k) ?? []), s]);
  }
  const versByApp = new Map<string, Row[]>();
  for (const v of (versRes.data ?? []) as Row[]) {
    const k = String(v.application_id);
    versByApp.set(k, [...(versByApp.get(k) ?? []), v]);
  }
  const filesByVersion = new Map<string, Row[]>();
  for (const f of (filesRes.data ?? []) as Row[]) {
    const k = String(f.version_id);
    filesByVersion.set(k, [...(filesByVersion.get(k) ?? []), f]);
  }

  const apps: Record<string, AppDraft> = {};
  for (const row of (appsRes.data ?? []) as Row[]) {
    const slug = str(row.slug);
    const appId = String(row.id);
    const shotRows = shotsByApp.get(appId) ?? [];
    const screenshotPaths = shotRows.map((s) => str(s.storage_path));
    const screenshots: string[] = [];
    for (const path of screenshotPaths) {
      const u = await signedUrl('app-screenshots', path);
      if (u) screenshots.push(u);
    }
    const versions = versByApp.get(appId) ?? [];
    const latest =
      versions.find((v) => v.is_latest === true) ?? versions[0] ?? null;
    const downloads: AppDownload[] = latest
      ? (filesByVersion.get(String(latest.id)) ?? []).map((f) => ({
          id: String(f.id),
          platform: str(f.platform, 'other'),
          arch: str(f.arch),
          fileName: str(f.file_name, 'download'),
          sizeMb:
            typeof f.file_size === 'number'
              ? Math.round((f.file_size as number) / 104857.6) / 10
              : null,
          sizeBytes: numOrNull(f.file_size),
          checksum: str(f.checksum_sha256) || null,
          source: f.storage_path ? 'storage' : 'external-url',
          externalUrl: str(f.external_url) || null,
          storagePath: str(f.storage_path) || null,
        }))
      : [];
    apps[slug] = {
      slug,
      name: str(row.name, slug),
      category: catName.get(String(row.category_id)) ?? 'General',
      tagline: str(row.tagline),
      description: str(row.description),
      accent: str(row.accent_color, '#2D81FF'),
      price: numOrNull(row.price),
      status: str(row.status) === 'Early alpha' ? 'Early alpha' : 'In development',
      platforms: strArr(row.platforms),
      webBuild: Boolean(row.web_build),
      features: strArr(row.features),
      glyph: str(row.glyph) || str(row.name).replace(/[^A-Za-z]/g, '').slice(0, 2),
      publishState: asPublishState(row.visibility_state, Boolean(row.is_published)),
      isFeatured: Boolean(row.is_featured),
      sortOrder: typeof row.sort_order === 'number' ? row.sort_order : 0,
      version: latest ? str(latest.version) : '',
      releaseNotes: latest ? str(latest.release_notes) : '',
      iconDataUrl: await signedUrl('app-icons', str(row.icon_path) || null),
      iconPath: str(row.icon_path) || null,
      screenshots,
      screenshotPaths,
      downloads,
    };
  }

  const settings = (settingsRes.data as Row | null) ?? {};
  const tutorials = ((tutRes.data ?? []) as Row[]).map((r) => ({
    slug: str(r.slug),
    title: str(r.title),
    level: str(r.level, 'Beginner'),
    minutes: typeof r.minutes === 'number' ? r.minutes : 5,
    summary: str(r.summary),
    body: strArr(r.body),
  }));
  const news = ((newsRes.data ?? []) as Row[]).map((r) => ({
    slug: str(r.slug),
    title: str(r.title),
    date: str(r.date_label),
    summary: str(r.summary),
    body: strArr(r.body),
  }));
  const faqItems = (fiRes.data ?? []) as Row[];
  const faq = ((fgRes.data ?? []) as Row[]).map((g) => ({
    topic: str(g.topic),
    items: faqItems
      .filter((i) => String(i.group_id) === String(g.id))
      .map((i) => ({ question: str(i.question), answer: str(i.answer) })),
  }));
  const users: AdminUser[] = ((usersRes.data ?? []) as Row[]).map((u) => ({
    id: String(u.id),
    name: str(u.display_name) || '—',
    email: str(u.email) || '—',
    role: str(u.role) === 'admin' ? 'admin' : 'user',
    status: str(u.status) === 'disabled' ? 'disabled' : 'active',
    createdAt: str(u.created_at).slice(0, 10),
    lastActiveAt: str(u.last_active_at) || null,
    countryCode: str(u.country_code) || null,
    countryName: str(u.country_name) || null,
    region: str(u.region) || null,
    forcePasswordChange: u.force_password_change === true,
  }));

  return {
    version: 1,
    apps,
    homepageCount:
      typeof settings.homepage_app_count === 'number' && settings.homepage_app_count >= 1
        ? Math.floor(settings.homepage_app_count as number)
        : 17,
    brandAccent: str(settings.accent_color, '#2D81FF'),
    siteName: str(settings.site_name, 'ArtPlugin'),
    tagline: str(settings.tagline, 'Create Beyond Limits.'),
    footerText: str(settings.footer_text, 'Create Beyond Limits.'),
    supportEmail: '',
    loginEnabled: Boolean(settings.login_enabled),
    tutorials,
    news,
    faq,
    users,
    activity: [{ at: new Date().toISOString(), text: 'Loaded workspace from Supabase database.' }],
  };
}

// ---------------------------------------------------------------------------
// Save one application (row + icon + screenshots + version/files).
// ---------------------------------------------------------------------------
export async function saveAppToDb(draft: AppDraft): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured yet.');
  const slug = draft.slug;

  const catSlug = slugify(draft.category);
  const catName = draft.category.trim() || 'General';
  const { data: cat, error: catErr } = await supabase
    .from('categories')
    .upsert({ slug: catSlug, name: catName, is_visible: true }, { onConflict: 'slug' })
    .select('id')
    .single();
  if (catErr || !cat) throw new Error(`Category save failed: ${catErr?.message ?? 'unknown'}`);

  let iconPath = draft.iconPath;
  if (draft.iconDataUrl?.startsWith('data:')) {
    const path = `icons/${slug}/icon.${extFromDataUrl(draft.iconDataUrl)}`;
    const blob = dataUrlToBlob(draft.iconDataUrl);
    const { error } = await supabase.storage
      .from('app-icons')
      .upload(path, blob, { upsert: true, contentType: blob.type });
    if (error) throw new Error(`Icon upload failed: ${error.message}`);
    iconPath = path;
  }

  const payload = {
    slug,
    name: draft.name,
    tagline: draft.tagline || null,
    description: draft.description || null,
    category_id: (cat as Row).id as string,
    icon_path: iconPath,
    accent_color: draft.accent,
    price: draft.price,
    status: draft.status,
    platforms: draft.platforms,
    features: draft.features.filter((f) => f.trim() !== ''),
    web_build: draft.webBuild,
    glyph: draft.glyph || null,
    sort_order: draft.sortOrder,
    is_featured: draft.isFeatured,
    visibility_state: draft.publishState,
  };
  const { data: appRow, error: appErr } = await supabase
    .from('applications')
    .upsert(payload, { onConflict: 'slug' })
    .select('id')
    .single();
  if (appErr || !appRow) throw new Error(`Application save failed: ${appErr?.message ?? 'unknown'}`);
  const appId = String((appRow as Row).id);

  // Screenshots: replace rows; upload new dataURL entries.
  await supabase.from('app_screenshots').delete().eq('application_id', appId);
  const shotRows: { application_id: string; storage_path: string; sort_order: number }[] = [];
  for (let i = 0; i < draft.screenshots.length; i++) {
    const shot = draft.screenshots[i];
    let path = draft.screenshotPaths[i] ?? null;
    if (shot.startsWith('data:')) {
      path = `screenshots/${slug}/${crypto.randomUUID()}.${extFromDataUrl(shot)}`;
      const blob = dataUrlToBlob(shot);
      const { error } = await supabase.storage
        .from('app-screenshots')
        .upload(path, blob, { contentType: blob.type });
      if (error) throw new Error(`Screenshot upload failed: ${error.message}`);
    }
    if (path) shotRows.push({ application_id: appId, storage_path: path, sort_order: i * 10 });
  }
  if (shotRows.length) {
    const { error } = await supabase.from('app_screenshots').insert(shotRows);
    if (error) throw new Error(`Screenshots save failed: ${error.message}`);
  }

  // Version + files: replace deterministically.
  await supabase.from('app_versions').delete().eq('application_id', appId);
  const versionLabel =
    draft.version.trim() || (draft.downloads.length ? '0.1.0' : '');
  if (versionLabel) {
    const isPub = draft.publishState === 'published';
    const { data: ver, error: verErr } = await supabase
      .from('app_versions')
      .insert({
        application_id: appId,
        version: versionLabel,
        release_notes: draft.releaseNotes || null,
        is_published: isPub,
        is_latest: isPub,
      })
      .select('id')
      .single();
    if (verErr || !ver) throw new Error(`Version save failed: ${verErr?.message ?? 'unknown'}`);
    const versionId = String((ver as Row).id);
    const fileRows: Record<string, unknown>[] = [];
    for (const d of draft.downloads) {
      let storagePath = d.storagePath;
      let externalUrl = d.externalUrl;
      const pending = takePendingFile(d.id);
      if (pending) {
        const path = `installers/${slug}/${versionLabel}/${d.fileName}`;
        const { error } = await supabase.storage
          .from('app-installers')
          .upload(path, pending, { upsert: true });
        if (error) throw new Error(`Installer upload failed: ${error.message}`);
        storagePath = path;
        externalUrl = null;
      } else if (!storagePath && !externalUrl) {
        continue; // metadata-only entry without bytes — never invent a link
      }
      fileRows.push({
        version_id: versionId,
        platform: d.platform,
        arch: d.arch || null,
        storage_path: storagePath,
        external_url: externalUrl,
        file_name: d.fileName,
        file_size: d.sizeBytes,
        checksum_sha256: d.checksum,
        sort_order: fileRows.length * 10,
      });
    }
    if (fileRows.length) {
      const { error } = await supabase.from('app_files').insert(fileRows);
      if (error) throw new Error(`Downloads save failed: ${error.message}`);
    }
  }
}

export async function setVisibilityDb(slug: string, state: PublishState): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured yet.');
  const { error } = await supabase
    .from('applications')
    .update({ visibility_state: state })
    .eq('slug', slug);
  if (error) throw new Error(error.message);
}

export async function deleteAppDb(slug: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured yet.');
  const { error } = await supabase.from('applications').delete().eq('slug', slug);
  if (error) throw new Error(error.message);
}

// ---------------------------------------------------------------------------
// Settings / content / users
// ---------------------------------------------------------------------------
export async function saveFeaturedDb(state: AdminState): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured yet.');
  for (const app of Object.values(state.apps)) {
    const { error } = await supabase
      .from('applications')
      .update({ is_featured: app.isFeatured })
      .eq('slug', app.slug);
    if (error) throw new Error(error.message);
  }
  const { error } = await supabase
    .from('site_settings')
    .update({ homepage_app_count: state.homepageCount })
    .eq('id', 1);
  if (error) throw new Error(error.message);
}

export async function saveBrandingDb(state: AdminState): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured yet.');
  const { error } = await supabase
    .from('site_settings')
    .update({
      site_name: state.siteName,
      tagline: state.tagline,
      footer_text: state.footerText,
      accent_color: state.brandAccent,
    })
    .eq('id', 1);
  if (error) throw new Error(error.message);
}

export async function saveContentDb(state: AdminState): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured yet.');

  await supabase.from('tutorials').delete().neq('slug', '');
  if (state.tutorials.length) {
    const { error } = await supabase.from('tutorials').insert(
      state.tutorials.map((t, i) => ({
        slug: t.slug,
        title: t.title,
        level: t.level,
        minutes: t.minutes,
        summary: t.summary || null,
        body: t.body,
        sort_order: i * 10,
      })),
    );
    if (error) throw new Error(`Tutorials save failed: ${error.message}`);
  }

  await supabase.from('news_posts').delete().neq('slug', '');
  if (state.news.length) {
    const { error } = await supabase.from('news_posts').insert(
      state.news.map((n, i) => ({
        slug: n.slug,
        title: n.title,
        date_label: n.date || null,
        summary: n.summary || null,
        body: n.body,
        sort_order: i * 10,
      })),
    );
    if (error) throw new Error(`News save failed: ${error.message}`);
  }

  await supabase.from('faq_groups').delete().neq('topic', '');
  for (let gi = 0; gi < state.faq.length; gi++) {
    const g = state.faq[gi];
    const { data: grow, error: gErr } = await supabase
      .from('faq_groups')
      .insert({ topic: g.topic, sort_order: gi * 10 })
      .select('id')
      .single();
    if (gErr || !grow) throw new Error(`FAQ save failed: ${gErr?.message ?? 'unknown'}`);
    if (g.items.length) {
      const { error } = await supabase.from('faq_items').insert(
        g.items.map((item, ii) => ({
          group_id: String((grow as Row).id),
          question: item.question,
          answer: item.answer || null,
          sort_order: ii * 10,
        })),
      );
      if (error) throw new Error(`FAQ save failed: ${error.message}`);
    }
  }
}

export async function setLoginEnabledDb(enabled: boolean): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured yet.');
  const { error } = await supabase
    .from('site_settings')
    .update({ login_enabled: enabled })
    .eq('id', 1);
  if (error) throw new Error(error.message);
}

export async function setUserStatusDb(id: string, status: 'active' | 'disabled'): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured yet.');
  const { error } = await supabase.from('profiles').update({ status }).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function anonymizeUserDb(id: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured yet.');
  const { error } = await supabase
    .from('profiles')
    .update({ email: null, display_name: null, avatar_url: null, status: 'disabled' })
    .eq('id', id);
  if (error) throw new Error(error.message);
}

export async function resetPasswordDb(email: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured yet.');
  const { error } = await supabase.auth.resetPasswordForEmail(email);
  if (error) throw new Error(error.message);
}
