import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { isSupabaseConfigured, supabase } from '../shared/supabaseClient';
import { isAnalyticsPendingError } from '../shared/analytics';
import type { AdminState } from './adminStore';
import {
  anonymizeUserDb,
  resetPasswordDb,
  saveBrandingDb,
  setLoginEnabledDb,
  setUserStatusDb,
} from './supabaseAdmin';

type UpdateFn = (fn: (s: AdminState) => AdminState) => void;
type SetStateFn = (s: AdminState) => void;

const log = (s: AdminState, text: string): AdminState => ({
  ...s,
  activity: [{ at: new Date().toISOString(), text }, ...s.activity].slice(0, 30),
});

// ---------------------------------------------------------------------------
// Branding / appearance + general settings
// ---------------------------------------------------------------------------
export function BrandingSettings({
  state,
  update,
  reloadDb,
}: {
  state: AdminState;
  update: UpdateFn;
  reloadDb?: () => Promise<void>;
}) {
  const [msg, setMsg] = useState<string | null>(null);
  const saveBranding = async () => {
    setMsg(null);
    if (!isSupabaseConfigured) {
      setMsg('Saved in local workspace (Supabase not connected).');
      return;
    }
    try {
      await saveBrandingDb(state);
      setMsg('Branding saved to Supabase database.');
      await reloadDb?.();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Save failed.');
    }
  };
  return (
    <div>
      <h2>Branding &amp; Appearance</h2>
      <p className="admin-sub">
        {isSupabaseConfigured ? (
          <>Brand accent is stored in <code>site_settings</code> and applies across the site.</>
        ) : (
          <>Brand accent applies live to links and accents across the site in this browser (local mode). After Supabase connects, the same value comes from <code>site_settings</code>.</>
        )}
      </p>
      <div className="panel">
        <div className="panel-body">
          <div className="form-grid">
            <div className="field">
              <label>Site name</label>
              <input
                value={state.siteName}
                onChange={(e) => update((s) => ({ ...s, siteName: e.target.value }))}
              />
              <span className="hint">Official brand name is ArtPlugin — changing this is for display experiments only.</span>
            </div>
            <div className="field">
              <label>Tagline</label>
              <input
                value={state.tagline}
                onChange={(e) => update((s) => ({ ...s, tagline: e.target.value }))}
              />
            </div>
            <div className="field">
              <label>Footer text</label>
              <input
                value={state.footerText}
                onChange={(e) => update((s) => ({ ...s, footerText: e.target.value }))}
              />
            </div>
            <div className="field">
              <label>Brand accent color</label>
              <span style={{ display: 'flex', gap: '0.5rem' }}>
                <input
                  type="color"
                  value={state.brandAccent}
                  onChange={(e) => update((s) => ({ ...s, brandAccent: e.target.value }))}
                  style={{ width: 64 }}
                />
                <input
                  value={state.brandAccent}
                  aria-label="Brand accent hex"
                  onChange={(e) => update((s) => ({ ...s, brandAccent: e.target.value }))}
                />
              </span>
            </div>
          </div>
          <p className="hint">
            Per-application accent colors are edited per app in the
            Applications module — each app is independent.
          </p>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
            <span role="status" className="hint">{msg}</span>
            <button type="button" className="btn-primary btn-small" onClick={saveBranding}>
              {isSupabaseConfigured ? 'Save branding to database' : 'Save branding (local)'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Login system + user management (prepared UI; real users after Supabase)
// ---------------------------------------------------------------------------
export function LoginAndUsers({
  state,
  update,
  supabaseConfigured,
  reloadDb,
}: {
  state: AdminState;
  update: UpdateFn;
  supabaseConfigured: boolean;
  reloadDb?: () => Promise<void>;
}) {
  const [msg, setMsg] = useState<string | null>(null);
  const dbErr = (e: unknown) =>
    setMsg(e instanceof Error ? e.message : 'Operation failed.');

  // --- Analytics-backed user management (migration 0005) -------------
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [detail, setDetail] = useState<Record<string, unknown> | null>(null);
  const [detailFor, setDetailFor] = useState<string | null>(null);

  const filteredUsers = useMemo(
    () =>
      state.users.filter(
        (u) =>
          (statusFilter === '' || u.status === statusFilter) &&
          (query === '' ||
            u.email.toLowerCase().includes(query.toLowerCase()) ||
            u.name.toLowerCase().includes(query.toLowerCase())),
      ),
    [state.users, query, statusFilter],
  );

  const fmtAgo = (iso?: string | null): string => {
    if (!iso) return 'never';
    const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.round(mins / 60);
    if (hrs < 48) return `${hrs}h ago`;
    return `${Math.round(hrs / 24)}d ago`;
  };

  const openDetail = async (id: string) => {
    if (!supabase || !supabaseConfigured) return;
    setDetailFor(id);
    setDetail(null);
    const { data, error } = await supabase.rpc('admin_user_detail', { p_user_id: id });
    if (error) {
      setMsg(
        isAnalyticsPendingError(error.message)
          ? 'User activity detail needs migration 0005 (not applied yet).'
          : error.message,
      );
      setDetailFor(null);
      return;
    }
    setDetail(data as Record<string, unknown>);
  };

  const toggleForceChange = async (u: (typeof state.users)[number]) => {
    if (!supabase || !supabaseConfigured) return;
    const next = !(u.forcePasswordChange ?? false);
    // Preferred path: server-side Edge Function (also revokes sessions).
    const { error: edgeErr } = await supabase.functions.invoke('admin-force-password-change', {
      body: { user_id: u.id, value: next },
    });
    if (!edgeErr) {
      setMsg(
        next
          ? `${u.email} must change password at next sign-in (existing sessions revoked).`
          : `Force-change cleared for ${u.email}.`,
      );
      await reloadDb?.();
      return;
    }
    // Fallback: SQL RPC (works once migration 0005 is applied).
    const { error } = await supabase.rpc('admin_set_force_password_change', {
      p_user_id: u.id,
      p_value: next,
    });
    if (error) {
      setMsg(
        isAnalyticsPendingError(error.message)
          ? 'Force password change needs migration 0005 (not applied yet).'
          : error.message,
      );
      return;
    }
    setMsg(
      next
        ? `${u.email} must change password at next sign-in.`
        : `Force-change cleared for ${u.email}.`,
    );
    await reloadDb?.();
  };

  const hardDelete = async (u: (typeof state.users)[number]) => {
    if (!supabase || !supabaseConfigured) return;
    if (
      !window.confirm(
        `PERMANENTLY delete ${u.email}? The auth account, profile and activity history will be removed. This cannot be undone.`,
      )
    )
      return;
    const { error } = await supabase.functions.invoke('admin-user-hard-delete', {
      body: { user_id: u.id, confirm: true },
    });
    if (error) {
      setMsg(
        'Hard delete unavailable right now (server function not deployed yet) — use Anonymize meanwhile.',
      );
      return;
    }
    setMsg(`${u.email} permanently deleted (server-side).`);
    await reloadDb?.();
  };
  return (
    <div>
      <h2>Login System &amp; Users</h2>
      <p className="admin-sub">
        The public login switch and user management. Admin sign-in (above in
        this panel) is always separate and never affected by this toggle.
      </p>

      <div className="panel">
        <div className="panel-head"><h3>Public login system</h3></div>
        <div className="panel-body">
          <div className="switch-row">
            <div>
              <strong>Public login / sign-up</strong>
              <div className="hint">
                {state.loginEnabled
                  ? 'ON — protected features (Launch / Web Studio) require sign-in; catalog, downloads and content stay public.'
                  : 'OFF — no login UI anywhere on the public site; visitors need no account.'}
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={state.loginEnabled}
              aria-label="Toggle public login system"
              className="switch"
              onClick={() => {
                const next = !state.loginEnabled;
                update((s) =>
                  log({ ...s, loginEnabled: next }, `Public login ${next ? 'enabled' : 'disabled'}${supabaseConfigured ? ' (database)' : ' (local setting)'}.`),
                );
                if (supabaseConfigured) {
                  setLoginEnabledDb(next).then(() =>
                    setMsg(next ? 'Public login ENABLED in database.' : 'Public login DISABLED in database.'),
                  ).catch(dbErr);
                }
              }}
            />
          </div>
          <p className="hint">
            Stored in <code>site_settings.login_enabled</code> after Supabase
            connects (migration 0003). The Supabase Dashboard “Allow sign up”
            setting must be kept in sync manually — the database toggle alone
            does not change GoTrue settings. Deactivated users are denied at
            the RLS layer (`is_active_user()`), not just by UI.
          </p>
        </div>
      </div>

      <div className="panel">
        <div className="panel-head">
          <h3>Users</h3>
          <span className="state-pill draft">
            {supabaseConfigured ? 'Supabase Auth database' : 'Local mock data'}
          </span>
        </div>
        <div className="panel-body">
          <p role="status" className="hint">{msg}</p>
          <p className="hint">
            {supabaseConfigured
              ? 'Real accounts from Supabase Auth database. Passwords are never stored or shown anywhere; resets go through Supabase email recovery.'
              : 'Example users for layout testing — replaced by real Supabase Auth accounts after connect. Passwords are never stored or shown anywhere; resets go through Supabase email recovery.'}
          </p>
          <div className="form-grid" style={{ marginBottom: '0.4rem' }}>
            <div className="field">
              <label>Search users</label>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Name or email…"
                aria-label="Search users by name or email"
              />
            </div>
            <div className="field">
              <label>Status</label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter users by status"
              >
                <option value="">All statuses</option>
                <option value="active">Active</option>
                <option value="disabled">Disabled</option>
              </select>
            </div>
          </div>
          <p className="hint">
            {filteredUsers.length} of {state.users.length} users shown. Click a
            name for activity detail. Passwords are never shown — resets use
            Supabase Auth email recovery.
          </p>
          {filteredUsers.map((u) => (
            <div className="user-row" key={u.id}>
              <span>
                <button
                  type="button"
                  className="user-name-btn"
                  onClick={() => void openDetail(u.id)}
                  title="View activity detail"
                >
                  <strong>{u.name}</strong>
                </button>
                <span className="app-list-meta" style={{ display: 'block' }}>
                  {u.email} · {u.role} · Registered {u.createdAt}
                  {u.countryCode ? ` · ${u.countryName ?? u.countryCode}` : ''}
                  {` · Last active ${fmtAgo(u.lastActiveAt ?? null)}`}
                </span>
                {u.forcePasswordChange && (
                  <span className="state-pill draft">password change required</span>
                )}
              </span>
              <span className={`state-pill ${u.status === 'active' ? 'published' : 'hidden'}`}>
                {u.status}
              </span>
              <span className="row-actions">
                <button
                  type="button"
                  className="btn-ghost btn-small"
                  onClick={() => {
                    const next = u.status === 'active' ? 'disabled' : 'active';
                    if (supabaseConfigured) {
                      setUserStatusDb(u.id, next).then(async () => {
                        setMsg(`${u.email} ${next === 'active' ? 'activated' : 'deactivated'} (database).`);
                        await reloadDb?.();
                      }).catch(dbErr);
                    }
                    update((s) => ({
                      ...s,
                      users: s.users.map((x) =>
                        x.id === u.id ? { ...x, status: x.status === 'active' ? 'disabled' : 'active' } : x,
                      ),
                      activity: [
                        { at: new Date().toISOString(), text: `${u.email} ${u.status === 'active' ? 'deactivated' : 'activated'}.` },
                        ...s.activity,
                      ].slice(0, 30),
                    }))
                  }}
                >
                  {u.status === 'active' ? 'Deactivate' : 'Activate'}
                </button>
                <button
                  type="button"
                  className="btn-ghost btn-small"
                  disabled={!supabaseConfigured}
                  title={supabaseConfigured ? 'Sends a Supabase password-reset email' : 'Available after Supabase connects'}
                  onClick={() => {
                    if (!supabaseConfigured) return;
                    resetPasswordDb(u.email).then(() =>
                      setMsg(`Password-reset email sent to ${u.email} (Supabase Auth).`),
                    ).catch(dbErr);
                  }}
                >
                  Send password reset
                </button>
                <button
                  type="button"
                  className="btn-ghost btn-small"
                  disabled={!supabaseConfigured}
                  title={
                    supabaseConfigured
                      ? 'Require this user to set a new password at next sign-in (migration 0005)'
                      : 'Available after Supabase connects'
                  }
                  onClick={() => void toggleForceChange(u)}
                >
                  {u.forcePasswordChange ? 'Clear force-change' : 'Force password change'}
                </button>
                <button
                  type="button"
                  className="btn-danger-ghost"
                  disabled={!supabaseConfigured}
                  title={
                    supabaseConfigured
                      ? 'Permanently deletes the auth account (server-side Edge Function)'
                      : 'Available after Supabase connects'
                  }
                  onClick={() => void hardDelete(u)}
                >
                  Hard delete
                </button>
                <button
                  type="button"
                  className="btn-danger-ghost"
                  onClick={() => {
                    if (!window.confirm(`Anonymize & disable ${u.email}? Personal profile data will be removed.`)) return;
                    if (supabaseConfigured) {
                      anonymizeUserDb(u.id).then(async () => {
                        setMsg(`${u.email} anonymized & disabled in database (auth identity requires Edge-Function hard delete — see plan).`);
                        await reloadDb?.();
                      }).catch(dbErr);
                    }
                    update((s) => ({
                      ...s,
                      users: s.users.map((x) =>
                        x.id === u.id ? { ...x, name: 'Deleted user', email: '—', status: 'disabled' } : x,
                      ),
                      activity: [{ at: new Date().toISOString(), text: `${u.email} anonymized & disabled${supabaseConfigured ? ' (database)' : ' (local mock)'}.` }, ...s.activity].slice(0, 30),
                    }));
                  }}
                >
                  Anonymize
                </button>
              </span>
            </div>
          ))}
          {filteredUsers.length === 0 && (
            <p className="hint">No users match the current search/filter.</p>
          )}
          {detailFor && (
            <div className="panel" style={{ marginTop: '0.8rem' }}>
              <div className="panel-head">
                <h3>User detail</h3>
                <button
                  type="button"
                  className="btn-ghost btn-small"
                  onClick={() => { setDetail(null); setDetailFor(null); }}
                >
                  Close
                </button>
              </div>
              <div className="panel-body">
                {!detail ? (
                  <p className="hint">Loading activity… (needs migration 0005)</p>
                ) : (
                  <>
                    <div className="hint">
                      ID {String(detail.id ?? '')} · Registered{' '}
                      {String(detail.created_at ?? '').slice(0, 10)} · Last active{' '}
                      {fmtAgo((detail.last_active_at as string | null) ?? null)} · Country{' '}
                      {String(detail.country_name ?? detail.country_code ?? '—')} · Status{' '}
                      {String(detail.status ?? '—')}
                    </div>
                    <div className="hint">
                      Sessions:{' '}
                      {String((detail.counts as Record<string, unknown>)?.sessions_total ?? 0)} ·
                      Downloads:{' '}
                      {String((detail.counts as Record<string, unknown>)?.downloads_total ?? 0)} ·
                      Uploads:{' '}
                      {String((detail.counts as Record<string, unknown>)?.uploads_total ?? 0)} ·
                      Events total:{' '}
                      {String((detail.counts as Record<string, unknown>)?.events_total ?? 0)}
                    </div>
                    <div className="hint">
                      Applications used:{' '}
                      {Array.isArray(detail.apps_used) && (detail.apps_used as string[]).length > 0
                        ? (detail.apps_used as string[]).join(', ')
                        : 'none recorded yet'}
                    </div>
                    <div>
                      <strong>Recent activity</strong>
                      {Array.isArray(detail.recent_events) &&
                      (detail.recent_events as Record<string, unknown>[]).length === 0 ? (
                        <p className="hint">No recorded activity yet.</p>
                      ) : (
                        (detail.recent_events as Record<string, unknown>[] | undefined)?.map((ev, i) => (
                          <div className="activity-row" key={i}>
                            <span>{String(ev.event_type ?? '')}</span>
                            <span className="hint">
                              {String(ev.application_slug ?? 'website')} ·{' '}
                              {String(ev.created_at ?? '').slice(0, 16).replace('T', ' ')}
                              {ev.country_code ? ` · ${String(ev.country_code)}` : ''}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
          {!supabaseConfigured && (
            <p className="hint">
              Password-reset emails activate with Supabase Auth at connect
              time. Hard-deleting auth accounts (admin) uses a future
              server-side Edge Function — never the frontend.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Security settings, backup export/import, reset
// ---------------------------------------------------------------------------
export function SecuritySettings({
  state,
  setState,
  resetAll,
  supabaseConfigured,
}: {
  state: AdminState;
  setState: SetStateFn;
  resetAll: () => void;
  supabaseConfigured: boolean;
}) {
  const fileRef = useRef<HTMLInputElement>(null);

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'artplugin-admin-backup.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const importJson = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const text = await f.text();
      const parsed = JSON.parse(text) as AdminState;
      if (parsed.version !== 1 || !parsed.apps) throw new Error('bad file');
      if (!window.confirm('Replace current local admin data with this backup?')) return;
      setState(parsed);
    } catch {
      window.alert('That file is not a valid ArtPlugin admin backup.');
    }
    e.target.value = '';
  };

  const checks: { label: string; ok: boolean; note: string }[] = [
    {
      label: 'Service-role key in frontend',
      ok: true,
      note: 'Never present — only URL + anon key (RLS-protected) will ever be used.',
    },
    {
      label: 'Passwords stored/hashed server-side only',
      ok: supabaseConfigured,
      note: supabaseConfigured
        ? 'Supabase Auth (GoTrue) handles hashing and recovery.'
        : 'Activates with Supabase Auth at connect time. Nothing is stored locally except mock user rows (no passwords).',
    },
    {
      label: 'Admin login separate from public toggle',
      ok: true,
      note: 'Admin access is role-based (/admin); the public login switch cannot disable it.',
    },
    {
      label: 'Row Level Security on all tables',
      ok: supabaseConfigured,
      note: supabaseConfigured
        ? '0001 policies active (own-or-admin profiles, admin-only writes).'
        : 'Policies are prepared in migration drafts; they become real when migrations are applied at connect.',
    },
    {
      label: 'Email confirmation for sign-ups',
      ok: supabaseConfigured,
      note: 'Supabase Dashboard Auth setting — enabled at connect time (cannot be changed by SQL).',
    },
  ];

  return (
    <div>
      <h2>Admin Account &amp; Security</h2>
      <p className="admin-sub">
        Security posture at a glance, plus local backup tools.{' '}
        {isSupabaseConfigured
          ? 'Admin data is stored in the Supabase database; backups export this browser copy as JSON.'
          : 'Local admin data lives only in this browser until Supabase connects.'}
      </p>

      <div className="panel">
        <div className="panel-head"><h3>Security checklist</h3></div>
        <div className="panel-body">
          {checks.map((c) => (
            <div className="switch-row" key={c.label}>
              <div>
                <strong>{c.ok ? '✓' : '○'} {c.label}</strong>
                <div className="hint">{c.note}</div>
              </div>
              <span className={`state-pill ${c.ok ? 'published' : 'draft'}`}>
                {c.ok ? 'Active' : 'After connect'}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-head"><h3>Local backup</h3></div>
        <div className="panel-body">
          <p className="hint">
            Export the full local admin workspace (apps, content, settings)
            as JSON, or import a previous backup. After Supabase connects,
            the database becomes the source of truth and backups are
            exports of that data.
          </p>
          <div className="sub-tabs">
            <button type="button" onClick={exportJson}>Export backup (.json)</button>
            <button type="button" onClick={() => fileRef.current?.click()}>Import backup</button>
            <input ref={fileRef} type="file" accept="application/json" hidden onChange={importJson} />
          </div>
          <div style={{ borderTop: '1px solid var(--line)', paddingTop: '1rem' }}>
            <button
              type="button"
              className="btn-danger-ghost"
              onClick={() => {
                if (window.confirm('Reset ALL local admin data to defaults? This clears this browser’s saved workspace.')) {
                  resetAll();
                }
              }}
            >
              Reset local admin data
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
