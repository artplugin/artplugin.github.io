import { useMemo, useState, type ChangeEvent } from 'react';
import { AppIcon } from '../shared/ui';
import { isSupabaseConfigured } from '../shared/supabaseClient';
import {
  deleteAppDb,
  registerPendingFile,
  saveAppToDb,
  saveFeaturedDb,
  setVisibilityDb,
} from './supabaseAdmin';
import {
  uid,
  type AdminState,
  type AppDraft,
  type PublishState,
} from './adminStore';

type UpdateFn = (fn: (s: AdminState) => AdminState) => void;

// Free-text category with suggestions only — no predefined taxonomy, no limits.
const CATEGORY_SUGGESTIONS = [
  'Image Editor', 'Vector Illustration', 'Video Editor', 'Photo Library',
  'PDF', 'Motion Graphics & VFX', 'Animation', 'Page Layout',
  'Interface Design', '3D', 'Audio', 'Word Processing', 'Presentations',
  'CAD', 'Spreadsheets', 'Other',
];
const PLATFORM_CHOICES = ['Windows', 'macOS', 'Linux', 'Web'];
const DL_PLATFORMS = ['windows', 'macos', 'linux', 'web', 'other'];
const DL_ARCH = ['x64', 'arm64', 'universal', 'web', 'any'];

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

async function sha256Hex(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------
export function Dashboard({ state, goto }: { state: AdminState; goto: (s: string) => void }) {
  const apps = Object.values(state.apps);
  const published = apps.filter((a) => a.publishState === 'published').length;
  const featured = apps.filter((a) => a.isFeatured).length;
  const downloads = apps.reduce((n, a) => n + a.downloads.length, 0);
  const stats = [
    { label: 'Applications', value: String(apps.length) },
    { label: 'Published', value: String(published) },
    { label: 'Featured on homepage', value: String(featured) },
    { label: 'Download entries', value: String(downloads) },
    { label: 'Tutorials', value: String(state.tutorials.length) },
    { label: 'News posts', value: String(state.news.length) },
    { label: 'FAQ questions', value: String(state.faq.reduce((n, g) => n + g.items.length, 0)) },
    { label: isSupabaseConfigured ? 'Users' : 'Users (local mock)', value: String(state.users.length) },
  ];
  return (
    <div>
      <h2>Dashboard</h2>
      <p className="admin-sub">
        {isSupabaseConfigured
          ? 'Everything here reads from and saves to the Supabase database. Every app is independent — changing one never touches another.'
          : 'Everything here edits a local workspace (this browser). Every app is independent — changing one never touches another. When Supabase connects, this same data model maps to database tables.'}
      </p>
      <div className="stat-grid">
        {stats.map((s) => (
          <div className="stat-cell" key={s.label}>
            <div className="stat-num">{s.value}</div>
            <div className="stat-label">{s.label}</div>
          </div>
        ))}
      </div>
      <div className="panel">
        <div className="panel-head">
          <h3>Quick actions</h3>
        </div>
        <div className="panel-body">
          <div className="sub-tabs">
            <button type="button" onClick={() => goto('apps')}>Manage applications</button>
            <button type="button" onClick={() => goto('featured')}>Homepage featured</button>
            <button type="button" onClick={() => goto('content')}>Edit content</button>
            <button type="button" onClick={() => goto('system')}>Login system &amp; users</button>
          </div>
          <p className="hint">
            Public login is currently <strong>{state.loginEnabled ? 'ON' : 'OFF'}</strong>{' '}
            {isSupabaseConfigured ? 'in the database settings' : 'in local settings'}. Admin
            sign-in is always separate and unaffected.
          </p>
        </div>
      </div>
      <div className="panel">
        <div className="panel-head"><h3>Recent changes</h3></div>
        <div className="panel-body">
          {state.activity.length === 0 && <p className="hint">No changes yet.</p>}
          {state.activity.map((a, i) => (
            <div className="activity-row" key={i}>
              <time>{new Date(a.at).toLocaleString()}</time>
              <span>{a.text}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Application management (per-app isolated editor)
// ---------------------------------------------------------------------------
export function AppsManager({
  state,
  update,
  reloadDb,
}: {
  state: AdminState;
  update: UpdateFn;
  reloadDb?: () => Promise<void>;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [newSlug, setNewSlug] = useState('');
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const apps = useMemo(
    () => Object.values(state.apps).sort((x, y) => x.sortOrder - y.sortOrder),
    [state.apps],
  );
  const app = (selected && state.apps[selected]) || apps[0];
  const selSlug = app?.slug ?? null;

  const patch = (p: Partial<AppDraft>, log?: string) =>
    update((s) => {
      if (!selSlug) return s;
      const cur = s.apps[selSlug];
      if (!cur) return s;
      const next = { ...s, apps: { ...s.apps, [selSlug]: { ...cur, ...p } } };
      return log
        ? { ...next, activity: [{ at: new Date().toISOString(), text: log }, ...next.activity].slice(0, 30) }
        : next;
    });

  const createApp = () => {
    const slug = newSlug.trim().toLowerCase();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || state.apps[slug]) return;
    const maxOrder = Math.max(0, ...Object.values(state.apps).map((a) => a.sortOrder));
    const draft: AppDraft = {
      slug,
      name: slug.replace(/(^|-)(\w)/g, (_, __, c: string) => c.toUpperCase()).replace(/-/g, '') + 'Plugin',
      category: '',
      tagline: '',
      description: '',
      accent: '#2D81FF',
      price: null,
      status: 'In development',
      platforms: ['Windows', 'macOS', 'Linux'],
      webBuild: false,
      features: ['', '', '', '', '', ''],
      glyph: slug.slice(0, 2),
      publishState: 'draft',
      isFeatured: false,
      sortOrder: maxOrder + 10,
      version: '',
      releaseNotes: '',
      iconDataUrl: null,
      iconPath: null,
      screenshots: [],
      screenshotPaths: [],
      downloads: [],
    };
    update((s) => ({
      ...s,
      apps: { ...s.apps, [slug]: draft },
      activity: [{ at: new Date().toISOString(), text: `Created application ${draft.name}.` }, ...s.activity].slice(0, 30),
    }));
    setNewSlug('');
    setSelected(slug);
  };

  const deleteApp = async () => {
    if (!app) return;
    if (!window.confirm(`Delete ${app.name}? This cannot be undone.`)) return;
    try {
      if (isSupabaseConfigured) await deleteAppDb(app.slug);
    } catch (e) {
      setSaveMsg(e instanceof Error ? e.message : 'Delete failed.');
      return;
    }
    update((s) => {
      const apps = { ...s.apps };
      delete apps[app.slug];
      return {
        ...s,
        apps,
        activity: [{ at: new Date().toISOString(), text: `Deleted application ${app.name}.` }, ...s.activity].slice(0, 30),
      };
    });
    setSelected(null);
  };

  const saveApp = async () => {
    if (!app) return;
    setSaveMsg(null);
    if (!isSupabaseConfigured) {
      patch({}, `${app.name} saved (local workspace).`);
      setSaveMsg('Saved in local workspace (Supabase not connected).');
      return;
    }
    setSaving(true);
    try {
      await saveAppToDb(app);
      setSaveMsg(`${app.name} saved to Supabase database.`);
      await reloadDb?.();
    } catch (e) {
      setSaveMsg(e instanceof Error ? e.message : 'Save failed.');
    }
    setSaving(false);
  };

  const setVisibility = (st: PublishState) => {
    if (!app) return;
    patch({ publishState: st }, `${app.name} set to ${st}.`);
    if (isSupabaseConfigured) {
      setVisibilityDb(app.slug, st).catch((e) =>
        setSaveMsg(e instanceof Error ? e.message : 'Visibility update failed.'),
      );
    }
  };

  const onIcon = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const url = await fileToDataUrl(f);
    patch({ iconDataUrl: url }, `${app.name} icon updated.`);
    e.target.value = '';
  };

  const onScreenshots = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files ?? [])];
    if (!files.length) return;
    const urls = await Promise.all(files.map(fileToDataUrl));
    patch(
      { screenshots: [...app.screenshots, ...urls] },
      `${app.name}: ${urls.length} screenshot(s) added.`,
    );
    e.target.value = '';
  };

  return (
    <div>
      <h2>Applications</h2>
      <p className="admin-sub">
        Each application has its own isolated settings. Publish / Draft / Hide
        per app — the public site reflects published apps on reload.
      </p>

      <div className="panel">
        <div className="panel-head">
          <h3>All applications ({apps.length})</h3>
          <span style={{ display: 'inline-flex', gap: '0.5rem', alignItems: 'center' }}>
            <input
              aria-label="New app slug"
              placeholder="new-app-slug"
              value={newSlug}
              onChange={(e) => setNewSlug(e.target.value)}
              style={{ background: 'var(--bg)', border: '1px solid var(--line-strong)', color: 'var(--ink)', padding: '0.45rem 0.6rem', fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}
            />
            <button type="button" className="btn-primary btn-small" onClick={createApp}>Add application</button>
          </span>
        </div>
        <div>
          {apps.length === 0 && (
            <div className="empty-panel" style={{ margin: '1rem' }}>
              <strong>No applications yet</strong>
              Nothing is published because nothing has been added. Use “Add
              application” above to create your first app — any name, any
              number. There is no fixed catalog and no limit.
            </div>
          )}
          {apps.map((a) => (
            <button
              key={a.slug}
              type="button"
              className={'app-list-row' + (a.slug === selected ? ' is-on' : '')}
              onClick={() => setSelected(a.slug)}
            >
              <AppIcon app={toCatalogLike(a)} iconUrl={a.iconDataUrl} />
              <span style={{ minWidth: 0 }}>
                <span className="app-list-name">{a.name}</span>
                <span className="app-list-meta" style={{ display: 'block' }}>
                  {a.category} · /apps/{a.slug}
                </span>
              </span>
              <span style={{ marginLeft: 'auto', display: 'inline-flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                {a.isFeatured && <span className="state-pill featured">Featured</span>}
                <span className={`state-pill ${a.publishState}`}>{a.publishState}</span>
              </span>
            </button>
          ))}
        </div>
      </div>

      {app && (
        <div className="panel">
          <div className="panel-head">
            <h3>Editing: {app.name}</h3>
            <span className="seg" role="group" aria-label="Publish state">
              {(['published', 'draft', 'hidden'] as PublishState[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  data-state={st}
                  className={app.publishState === st ? 'is-on' : ''}
                  aria-pressed={app.publishState === st}
                  onClick={() => setVisibility(st)}
                >
                  {st}
                </button>
              ))}
            </span>
          </div>

          <div className="panel-body">
            <div className="form-grid">
              <div className="field">
                <label>App name</label>
                <input value={app.name} onChange={(e) => patch({ name: e.target.value })} />
              </div>
              <div className="field">
                <label>Slug (URL)</label>
                <input value={app.slug} disabled title="Slug is the identity of this app and cannot be changed; delete and recreate to rename" />
              </div>
              <div className="field">
                <label>Category (free text)</label>
                <input
                  list="app-category-suggestions"
                  value={app.category}
                  placeholder="Type any category…"
                  onChange={(e) => patch({ category: e.target.value })}
                />
                <datalist id="app-category-suggestions">
                  {CATEGORY_SUGGESTIONS.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>
              <div className="field">
                <label>Monogram (icon letters)</label>
                <input value={app.glyph} maxLength={2} onChange={(e) => patch({ glyph: e.target.value.slice(0, 2) })} />
              </div>
              <div className="field" style={{ gridColumn: '1 / -1' }}>
                <label>Tagline</label>
                <input value={app.tagline} onChange={(e) => patch({ tagline: e.target.value })} />
              </div>
              <div className="field" style={{ gridColumn: '1 / -1' }}>
                <label>Description</label>
                <textarea value={app.description} onChange={(e) => patch({ description: e.target.value })} />
              </div>
              <div className="field">
                <label>Accent color</label>
                <span style={{ display: 'flex', gap: '0.5rem' }}>
                  <input type="color" value={app.accent} onChange={(e) => patch({ accent: e.target.value })} style={{ width: 64 }} />
                  <input value={app.accent} onChange={(e) => patch({ accent: e.target.value })} aria-label="Accent hex" />
                </span>
              </div>
              <div className="field">
                <label>Price (USD, display-only, optional)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Not set"
                  value={app.price ?? ''}
                  onChange={(e) => patch({ price: e.target.value === '' ? null : Number(e.target.value) })}
                />
              </div>
              <div className="field">
                <label>Status</label>
                <select value={app.status} onChange={(e) => patch({ status: e.target.value as AppDraft['status'] })}>
                  <option>Early alpha</option>
                  <option>In development</option>
                </select>
              </div>
              <div className="field">
                <label>Version label</label>
                <input value={app.version} placeholder="e.g. 0.1.0 (shown when published)" onChange={(e) => patch({ version: e.target.value })} />
              </div>
              <div className="field">
                <label>Sort order</label>
                <input type="number" value={app.sortOrder} onChange={(e) => patch({ sortOrder: Number(e.target.value) || 0 })} />
              </div>
              <div className="field">
                <label>Release notes</label>
                <input value={app.releaseNotes} onChange={(e) => patch({ releaseNotes: e.target.value })} />
              </div>
            </div>

            <div className="field">
              <label>Platforms</label>
              <div style={{ display: 'flex', gap: '1.1rem', flexWrap: 'wrap' }}>
                {PLATFORM_CHOICES.map((p) => (
                  <label key={p} className="check-row">
                    <input
                      type="checkbox"
                      checked={app.platforms.includes(p)}
                      onChange={(e) =>
                        patch({
                          platforms: e.target.checked
                            ? [...app.platforms, p]
                            : app.platforms.filter((x) => x !== p),
                        })
                      }
                    />
                    {p}
                  </label>
                ))}
                <label className="check-row">
                  <input
                    type="checkbox"
                    checked={app.webBuild}
                    onChange={(e) => patch({ webBuild: e.target.checked })}
                  />
                  Web build planned
                </label>
                <label className="check-row">
                  <input
                    type="checkbox"
                    checked={app.isFeatured}
                    onChange={(e) => patch({ isFeatured: e.target.checked }, `${app.name} ${e.target.checked ? 'featured' : 'unfeatured'}.`)}
                  />
                  Featured on homepage
                </label>
              </div>
            </div>

            <div className="field">
              <label>Features / highlights (one per line)</label>
              <textarea
                style={{ minHeight: 130 }}
                value={app.features.join('\n')}
                onChange={(e) => patch({ features: e.target.value.split('\n') })}
              />
            </div>

            <div className="form-grid">
              <div className="field">
                <label>App icon / logo</label>
                <span style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <AppIcon app={toCatalogLike(app)} iconUrl={app.iconDataUrl} large />
                  <input type="file" accept="image/png,image/jpeg,image/webp" onChange={onIcon} aria-label="Upload app icon" />
                </span>
                <span className="hint">{isSupabaseConfigured ? 'Uploads to Supabase Storage (app-icons) when you save to the database.' : 'Local preview now; uploads to Supabase Storage (app-icons) after connect.'}</span>
              </div>
              <div className="field">
                <label>Screenshots</label>
                <input type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={onScreenshots} aria-label="Upload screenshots" />
                <span className="hint">{isSupabaseConfigured ? 'Stored in Supabase Storage (app-screenshots) and shown on the app page.' : 'Shown on the app page in local mode; Storage (app-screenshots) after connect.'}</span>
              </div>
            </div>

            {app.screenshots.length > 0 && (
              <div className="thumb-row">
                {app.screenshots.map((src, i) => (
                  <span className="thumb" key={i}>
                    <img src={src} alt={`Screenshot ${i + 1}`} />
                    <button
                      type="button"
                      aria-label={`Remove screenshot ${i + 1}`}
                      onClick={() =>
                        patch({
                          screenshots: app.screenshots.filter((_, j) => j !== i),
                          screenshotPaths: app.screenshotPaths.filter((_, j) => j !== i),
                        })
                      }
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}

            <DownloadsEditor app={app} patch={patch} />

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
              <span role="status" className="hint">{saveMsg}</span>
              <span style={{ display: 'inline-flex', gap: '0.6rem' }}>
                <button type="button" className="btn-primary btn-small" disabled={saving} onClick={saveApp}>
                  {saving ? 'Saving…' : isSupabaseConfigured ? 'Save to database' : 'Save (local)'}
                </button>
                <button type="button" className="btn-danger-ghost" onClick={deleteApp}>
                  Delete {app.name}
                </button>
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function toCatalogLike(a: AppDraft): Parameters<typeof AppIcon>[0]['app'] {
  return {
    slug: a.slug,
    name: a.name,
    prefix: a.name.replace(/Plugin$/, ''),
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
  };
}

function DownloadsEditor({
  app,
  patch,
}: {
  app: AppDraft;
  patch: (p: Partial<AppDraft>, log?: string) => void;
}) {
  const [platform, setPlatform] = useState('windows');
  const [arch, setArch] = useState('x64');
  const [externalUrl, setExternalUrl] = useState('');
  const [picked, setPicked] = useState<{ id: string; name: string; sizeMb: number; sizeBytes: number; checksum: string } | null>(null);

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const checksum = await sha256Hex(f);
    const id = uid();
    registerPendingFile(id, f);
    setPicked({ id, name: f.name, sizeMb: Math.round((f.size / 1048576) * 10) / 10, sizeBytes: f.size, checksum });
    e.target.value = '';
  };

  const add = () => {
    if (externalUrl.trim()) {
      if (!/^https:\/\//i.test(externalUrl.trim())) return;
      patch(
        {
          downloads: [
            ...app.downloads,
            { id: uid(), platform, arch, fileName: externalUrl.trim().split('/').pop() || 'download', sizeMb: null, sizeBytes: null, checksum: null, source: 'external-url', externalUrl: externalUrl.trim(), storagePath: null },
          ],
        },
        `${app.name}: external download added.`,
      );
      setExternalUrl('');
      return;
    }
    if (!picked) return;
    patch(
      {
        downloads: [
          ...app.downloads,
          { id: picked.id, platform, arch, fileName: picked.name, sizeMb: picked.sizeMb, sizeBytes: picked.sizeBytes, checksum: picked.checksum, source: 'local-file', externalUrl: null, storagePath: null },
        ],
      },
      `${app.name}: installer ${picked.name} registered (local).`,
    );
    setPicked(null);
  };

  return (
    <div className="field">
      <label>Downloads &amp; installers</label>
      <span className="hint">
        No fake links: entries appear only when you pick a real file (its
        SHA-256 is computed here) or paste a real HTTPS URL.{' '}
        {isSupabaseConfigured
          ? 'Local files upload to Supabase Storage (app-installers) when you save to the database.'
          : 'Local files upload to Supabase Storage (app-installers) after connect — until then they are registered metadata only, not downloadable.'}
      </span>
      {app.downloads.map((d) => (
        <div className="dl-edit-row" key={d.id}>
          <div>
            <div className="dl-label">{d.platform}{d.arch ? ` · ${d.arch}` : ''}</div>
            <div className="dl-file">{d.fileName}{d.sizeMb ? ` · ${d.sizeMb} MB` : ''}</div>
            {d.checksum && <div className="dl-file" style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem' }}>SHA-256 {d.checksum.slice(0, 16)}…</div>}
            {d.source === 'local-file' && <div className="dl-file">Local file — upload pending (Supabase)</div>}
          </div>
          <span></span>
          <span></span>
          <button
            type="button"
            className="btn-danger-ghost"
            onClick={() => patch({ downloads: app.downloads.filter((x) => x.id !== d.id) })}
          >
            Remove
          </button>
        </div>
      ))}
      <div className="dl-edit-row" style={{ borderBottom: 0 }}>
        <div className="field">
          <label>Platform</label>
          <select value={platform} onChange={(e) => setPlatform(e.target.value)}>
            {DL_PLATFORMS.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
        <div className="field">
          <label>Arch</label>
          <select value={arch} onChange={(e) => setArch(e.target.value)}>
            {DL_ARCH.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
        <div className="field">
          <label>Installer file (local)</label>
          <input type="file" onChange={onFile} aria-label="Pick installer file" />
          {picked && <span className="hint">{picked.name} · {picked.sizeMb} MB · SHA-256 {picked.checksum.slice(0, 16)}…</span>}
        </div>
        <button type="button" className="btn-primary btn-small" onClick={add}>Add download</button>
      </div>
      <div className="field">
        <label>Or external HTTPS URL (optional)</label>
        <input value={externalUrl} placeholder="https://…" onChange={(e) => setExternalUrl(e.target.value)} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Homepage featured control
// ---------------------------------------------------------------------------
export function FeaturedManager({
  state,
  update,
  reloadDb,
}: {
  state: AdminState;
  update: UpdateFn;
  reloadDb?: () => Promise<void>;
}) {
  const [msg, setMsg] = useState<string | null>(null);
  const saveFeatured = async () => {
    setMsg(null);
    if (!isSupabaseConfigured) {
      update((s) => ({
        ...s,
        activity: [{ at: new Date().toISOString(), text: 'Homepage featured saved (local workspace).' }, ...s.activity].slice(0, 30),
      }));
      setMsg('Saved in local workspace (Supabase not connected).');
      return;
    }
    try {
      await saveFeaturedDb(state);
      setMsg('Featured selection saved to Supabase database.');
      await reloadDb?.();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Save failed.');
    }
  };

  const apps = Object.values(state.apps).sort((x, y) => x.sortOrder - y.sortOrder);
  const featured = apps.filter((a) => a.isFeatured && a.publishState === 'published');
  const lineup = (featured.length > 0 ? featured : apps.filter((a) => a.publishState === 'published')).slice(
    0,
    state.homepageCount,
  );

  const toggle = (slug: string, on: boolean) =>
    update((s) => {
      const cur = s.apps[slug];
      if (!cur) return s;
      return {
        ...s,
        apps: { ...s.apps, [slug]: { ...cur, isFeatured: on } },
        activity: [{ at: new Date().toISOString(), text: `${cur.name} ${on ? 'featured' : 'unfeatured'} on homepage.` }, ...s.activity].slice(0, 30),
      };
    });

  return (
    <div>
      <h2>Homepage Featured Apps</h2>
      <p className="admin-sub">
        Choose which published apps appear in the homepage lineup and how many.
        If nothing is featured, the homepage falls back to the first N
        published apps.
      </p>
      <div className="panel">
        <div className="panel-body">
          <div className="field" style={{ maxWidth: 220 }}>
            <label>Homepage app count (1 or more — no limit)</label>
            <input
              type="number"
              min={1}
              value={state.homepageCount}
              onChange={(e) =>
                update((s) => ({
                  ...s,
                  homepageCount: Math.max(1, Number(e.target.value) || 1),
                }))
              }
            />
          </div>
          {apps.map((a) => (
            <label className="check-row" key={a.slug} style={{ borderBottom: '1px solid var(--line)', paddingBottom: '0.6rem' }}>
              <input
                type="checkbox"
                checked={a.isFeatured}
                disabled={a.publishState !== 'published'}
                onChange={(e) => toggle(a.slug, e.target.checked)}
              />
              <span>
                <strong>{a.name}</strong> <span className="hint">— {a.publishState}{a.publishState !== 'published' ? ' (feature after publish)' : ''}</span>
              </span>
            </label>
          ))}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
            <span role="status" className="hint">{msg}</span>
            <button type="button" className="btn-primary btn-small" onClick={saveFeatured}>
              {isSupabaseConfigured ? 'Save featured to database' : 'Save featured (local)'}
            </button>
          </div>
        </div>
      </div>
      <div className="panel">
        <div className="panel-head"><h3>Homepage lineup preview</h3></div>
        <div className="panel-body">
          {lineup.length === 0 ? (
            <p className="hint">No published apps — the lineup will be empty.</p>
          ) : (
            lineup.map((a, i) => (
              <div className="activity-row" key={a.slug}>
                <span className="p-num" style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: 'var(--faint)' }}>
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span>{a.name} — {a.category}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
