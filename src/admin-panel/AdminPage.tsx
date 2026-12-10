import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { isSupabaseConfigured, supabase } from '../shared/supabaseClient';
import { currentUserEmail, isCurrentUserAdmin, signIn, signOut } from '../shared/data';
import { usePageTitle } from '../shared/ui';
import { useAdminState } from './adminStore';
import { fetchDbState } from './supabaseAdmin';
import { AppsManager, Dashboard, FeaturedManager } from './AdminApps';
import { ContentManager } from './AdminContent';
import { AnalyticsDashboard } from './AdminAnalytics';
import { BrandingSettings, LoginAndUsers, SecuritySettings } from './AdminSystem';
import './admin.css';

type Section = 'dashboard' | 'apps' | 'featured' | 'branding' | 'content' | 'system' | 'security';

const NAV: { id: Section; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'apps', label: 'Applications' },
  { id: 'featured', label: 'Homepage Featured' },
  { id: 'branding', label: 'Branding & Appearance' },
  { id: 'content', label: 'Content' },
  { id: 'system', label: 'Login & Users' },
  { id: 'security', label: 'Security & Backup' },
];

/**
 * ArtPlugin Admin Panel.
 * - Supabase NOT configured: full local workspace (localStorage), explicitly
 *   labelled. The public site reflects these edits in local mode.
 * - Supabase configured: admin-only sign-in gates the panel (role checked
 *   server-side via RLS); editors still write to the local workspace until
 *   the CRUD connect phase wires them to database tables.
 * Admin access NEVER depends on the public login toggle.
 */
export default function AdminPage() {
  usePageTitle('Admin');
  const { state, setState, update, resetAll } = useAdminState();
  const [section, setSection] = useState<Section>('dashboard');

  // Supabase-mode gate state
  const [email, setEmail] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [formEmail, setFormEmail] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [signInError, setSignInError] = useState<string | null>(null);

  const loadSession = async () => {
    const em = await currentUserEmail();
    setEmail(em);
    setIsAdmin(em ? await isCurrentUserAdmin() : false);
  };

  useEffect(() => {
    if (supabase) void loadSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Supabase mode: database is the source of truth. Load the workspace
  // from the DB once the admin gate passes; saves push back via reloadDb.
  const [dbReady, setDbReady] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const dbLoadStarted = useRef(false);
  const reloadDb = useCallback(async () => {
    try {
      const s = await fetchDbState();
      setState((prev) => ({
        ...s,
        activity: [...s.activity, ...prev.activity].slice(0, 30),
      }));
      setDbError(null);
      setDbReady(true);
    } catch (e) {
      setDbError(e instanceof Error ? e.message : 'Failed to load Supabase workspace.');
    }
  }, [setState]);

  useEffect(() => {
    if (isSupabaseConfigured && isAdmin && !dbLoadStarted.current) {
      dbLoadStarted.current = true;
      void reloadDb();
    }
  }, [isSupabaseConfigured, isAdmin, reloadDb]);

  // Live brand accent preview while editing in local mode.
  useEffect(() => {
    if (!isSupabaseConfigured) {
      document.documentElement.style.setProperty('--accent', state.brandAccent);
    }
  }, [state.brandAccent]);

  const submitSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setSigningIn(true);
    setSignInError(null);
    try {
      const { error } = await signIn(formEmail.trim(), formPassword);
      if (error) setSignInError(error.message);
      else await loadSession();
    } catch (err) {
      setSignInError(err instanceof Error ? err.message : 'Sign-in failed.');
    }
    setSigningIn(false);
  };

  // ---- Supabase-mode gate (admin-only, always independent of public toggle)
  if (isSupabaseConfigured) {
    if (isAdmin === null) {
      return (
        <div className="page">
          <div className="content-head"><h1 className="h-display">Admin Panel</h1></div>
          <div className="wrap"><div className="empty-panel">Checking your session…</div></div>
        </div>
      );
    }
    if (!email) {
      return (
        <div className="page">
          <div className="content-head">
            <span className="meta-line">Admin access only</span>
            <h1 className="h-display">Admin sign-in</h1>
            <p className="lede">This sign-in exists only for the site administrator. There is no public sign-up.</p>
          </div>
          <div className="auth-wrap">
            <form className="auth-card" onSubmit={submitSignIn}>
              {signInError && <div className="form-error" role="alert">{signInError}</div>}
              <div className="field">
                <label htmlFor="admin-email">Email</label>
                <input id="admin-email" type="email" required autoComplete="username" value={formEmail} onChange={(e) => setFormEmail(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="admin-password">Password</label>
                <input id="admin-password" type="password" required autoComplete="current-password" value={formPassword} onChange={(e) => setFormPassword(e.target.value)} />
              </div>
              <button type="submit" className="btn-primary" disabled={signingIn}>
                {signingIn ? 'Signing in…' : 'Sign in as admin'}
              </button>
            </form>
          </div>
        </div>
      );
    }
    if (!isAdmin) {
      return (
        <div className="page">
          <div className="content-head"><h1 className="h-display">Admin access required</h1></div>
          <div className="wrap">
            <div className="empty-panel">
              <strong>Signed in as {email} — not an administrator</strong>
              Admin roles are granted in the database by the site owner and
              cannot be self-assigned.
              <div style={{ marginTop: '1rem' }}>
                <button type="button" className="btn-ghost" onClick={async () => { await signOut(); setEmail(null); setIsAdmin(false); }}>
                  Sign out
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }
  }

  const publishedCount = Object.values(state.apps).filter((a) => a.publishState === 'published').length;

  return (
    <div className="page">
      <div className="admin-shell">
        <aside className="admin-side">
          <div className="admin-side-title">ArtPlugin Admin</div>
          <nav className="admin-nav" aria-label="Admin sections">
            {NAV.map((n) => (
              <button
                key={n.id}
                type="button"
                className={section === n.id ? 'is-on' : ''}
                aria-current={section === n.id ? 'page' : undefined}
                onClick={() => setSection(n.id)}
              >
                {n.label}
                {n.id === 'apps' && <span className="nav-count">{publishedCount}/{Object.keys(state.apps).length}</span>}
                {n.id === 'system' && <span className="nav-count">{state.users.length}</span>}
              </button>
            ))}
          </nav>
          <div className="admin-side-foot">
            <span className="local-badge">
              {isSupabaseConfigured ? `Connected · ${email ?? ''}` : 'Local mode'}
            </span>
            <div style={{ marginTop: '0.7rem', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              <Link to="/" className="footer-cta">← View website</Link>
              {isSupabaseConfigured && (
                <button
                  type="button"
                  className="btn-ghost btn-small"
                  onClick={async () => { await signOut(); setEmail(null); setIsAdmin(false); }}
                >
                  Sign out
                </button>
              )}
            </div>
          </div>
        </aside>

        <main className="admin-main">
          {!isSupabaseConfigured && (
            <div className="empty-panel" style={{ marginBottom: '1.2rem' }}>
              <strong>Local workspace mode — Supabase not connected</strong>
              Every control below works and persists in this browser
              (localStorage), and the public site reflects published apps,
              featured selection, content and colors in local mode. At
              Supabase connect time this identical data model maps to
              database tables and Storage — no redesign needed.
            </div>
          )}

          {isSupabaseConfigured && !dbReady && !dbError && (
            <div className="empty-panel" style={{ marginBottom: '1.2rem' }}>
              <strong>Loading workspace from Supabase database…</strong>
            </div>
          )}
          {isSupabaseConfigured && dbError && (
            <div className="empty-panel" style={{ marginBottom: '1.2rem' }}>
              <strong>Database load failed</strong>
              {dbError} — check that migrations 0001–0003 have been applied,
              then refresh. Nothing is being read from local mock data in
              connected mode.
            </div>
          )}

          {section === 'dashboard' && (
            <>
              <AnalyticsDashboard state={state} goto={(s) => setSection(s as Section)} />
              <Dashboard state={state} goto={(s) => setSection(s as Section)} />
            </>
          )}
          {section === 'apps' && <AppsManager state={state} update={update} reloadDb={reloadDb} />}
          {section === 'featured' && <FeaturedManager state={state} update={update} reloadDb={reloadDb} />}
          {section === 'branding' && <BrandingSettings state={state} update={update} reloadDb={reloadDb} />}
          {section === 'content' && <ContentManager state={state} update={update} reloadDb={reloadDb} />}
          {section === 'system' && (
            <LoginAndUsers state={state} update={update} supabaseConfigured={isSupabaseConfigured} reloadDb={reloadDb} />
          )}
          {section === 'security' && (
            <SecuritySettings
              state={state}
              setState={setState}
              resetAll={resetAll}
              supabaseConfigured={isSupabaseConfigured}
            />
          )}
        </main>
      </div>
    </div>
  );
}
