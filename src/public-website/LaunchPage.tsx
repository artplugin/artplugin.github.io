import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  getCatalog,
  getLoginEnabled,
  signIn,
  signOut,
  type AppWithAssets,
} from '../shared/data';
import { isSupabaseConfigured, supabase } from '../shared/supabaseClient';
import { AppIcon, usePageTitle } from '../shared/ui';

/**
 * Launch App — front door to the web experience.
 *
 * Local mode (Supabase not configured): informational only, no sign-in
 * anywhere (the admin-only sign-in lives inside /admin).
 *
 * Connected mode: the public login switch (site_settings.login_enabled,
 * migration 0003) decides. OFF -> no login UI, everything public.
 * ON -> sign-in / create-account here; protected web builds unlock after
 * sign-in. Account deletion uses the delete_my_account() RPC with the
 * agreed honest semantics: 'deleted' only on real auth deletion,
 * otherwise an explicit failure message (never a false success claim).
 */
export default function LaunchPage() {
  usePageTitle('Launch App');
  const [apps, setApps] = useState<AppWithAssets[]>([]);
  const [loginEnabled, setLoginEnabled] = useState<boolean | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Admin-set "change password at next login" flag (migration 0005).
  const [forceChange, setForceChange] = useState(false);
  const [newPw, setNewPw] = useState('');
  const [newPw2, setNewPw2] = useState('');

  useEffect(() => {
    let alive = true;
    getCatalog().then((rows) => {
      if (alive) setApps(rows);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    let alive = true;
    void getLoginEnabled().then((v) => {
      if (alive) setLoginEnabled(v);
    });
    void supabase.auth.getUser().then(({ data }) => {
      if (alive) setUserEmail(data.user?.email ?? null);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user?.email ?? null);
    });
    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const webApps = apps.filter((a) => a.webBuild);
  const loginOn = isSupabaseConfigured && loginEnabled === true;
  const protectedGate = loginOn && !userEmail;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setMsg(null);
    try {
      if (mode === 'signin') {
        const { error } = await signIn(email.trim(), password);
        if (error) setMsg(error.message);
        else setMsg('Signed in.');
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { display_name: displayName.trim() || undefined },
          },
        });
        if (error) setMsg(error.message);
        else if (data.session)
          setMsg('Account created and signed in.');
        else
          setMsg(
            'Account created — check your email inbox to confirm your address, then sign in.',
          );
      }
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Something went wrong.');
    }
    setBusy(false);
  };

  useEffect(() => {
    if (!userEmail || !supabase) {
      setForceChange(false);
      return;
    }
    let alive = true;
    void (async () => {
      // Preferred: server-side decision (Edge Function). Falls back to
      // the SQL RPC so the gate works in every deployment state.
      try {
        const { data, error } = await supabase.functions.invoke('force-change-status');
        const force = (data as { force?: unknown } | null)?.force;
        if (!error && typeof force === 'boolean') {
          if (alive) setForceChange(force);
          return;
        }
      } catch {
        /* fall through to RPC */
      }
      const { data, error } = await supabase.rpc('my_force_password_change');
      if (alive && !error) setForceChange(data === true);
    })();
    return () => {
      alive = false;
    };
  }, [userEmail]);

  const submitForceChange = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    if (newPw !== newPw2) {
      setMsg('New passwords do not match.');
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPw });
      if (error) {
        setMsg(error.message);
      } else {
        await supabase.rpc('clear_my_force_password_change').then(() => undefined, () => undefined);
        setForceChange(false);
        setNewPw('');
        setNewPw2('');
        setMsg('Password updated. The admin-set change requirement is cleared.');
      }
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Password change failed.');
    }
    setBusy(false);
  };

  const deleteMine = async () => {
    if (!supabase) return;
    if (
      !window.confirm(
        'Delete your account? This removes your profile data and attempts to delete your sign-in account.',
      )
    )
      return;
    setBusy(true);
    setMsg(null);
    try {
      const { data, error } = await supabase.rpc('delete_my_account');
      if (error) {
        setMsg(
          'Account was NOT fully deleted (deletion failed). Your profile data stays as-is — please contact support to complete removal.',
        );
      } else if (data === 'deleted') {
        setMsg(
          'Your account and personal data have been deleted. You will be signed out now.',
        );
        await signOut();
        setUserEmail(null);
      } else {
        // 'failed' — honest semantics: profile scrubbed+disabled, but the
        // auth identity survives. Never claim deletion here.
        setMsg(
          'Account was NOT fully deleted: your profile data was removed and the account disabled, but your sign-in account still exists. Contact support to finish removal.',
        );
        await signOut();
        setUserEmail(null);
      }
    } catch {
      setMsg('Account deletion failed unexpectedly. Nothing was claimed as deleted.');
    }
    setBusy(false);
  };

  return (
    <div className="page">
      <div className="content-head">
        <span className="meta-line">Launch App</span>
        <h1 className="h-display">What will you craft today?</h1>
        <p className="lede">
          {loginOn
            ? 'Public login is on: sign in below to open protected web builds. The catalog, downloads and content stay public for everyone.'
            : 'No account needed — ever — to visit or use ArtPlugin. Web builds arrive app by app as first releases ship; until then, the desktop apps (working fully offline) and this page keep you oriented.'}
        </p>
        <div className="suite-btns">
          <Link to="/studio" className="btn-primary">Open ArtPlugin Studio</Link>
          <Link to="/download" className="btn-ghost">Get the apps</Link>
        </div>
      </div>

      {isSupabaseConfigured && loginEnabled === false && (
        <div className="wrap">
          <div className="empty-panel">
            <strong>Public login is currently off</strong>
            The site admin has turned public sign-in off, so there is nothing
            to log into. Everything on this page is open to browse.
          </div>
        </div>
      )}

      {loginOn && !userEmail && (
        <div className="auth-wrap">
          <form className="auth-card" onSubmit={submit}>
            <div className="sub-tabs" style={{ marginBottom: '0.4rem' }}>
              <button
                type="button"
                className={mode === 'signin' ? 'is-on' : ''}
                onClick={() => setMode('signin')}
              >
                Sign in
              </button>
              <button
                type="button"
                className={mode === 'signup' ? 'is-on' : ''}
                onClick={() => setMode('signup')}
              >
                Create account
              </button>
            </div>
            {msg && (
              <div className="form-error" role="status">
                {msg}
              </div>
            )}
            {mode === 'signup' && (
              <div className="field">
                <label htmlFor="launch-name">Display name (optional)</label>
                <input
                  id="launch-name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  autoComplete="name"
                />
              </div>
            )}
            <div className="field">
              <label htmlFor="launch-email">Email</label>
              <input
                id="launch-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="launch-password">Password</label>
              <input
                id="launch-password"
                type="password"
                required
                minLength={6}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <button type="submit" className="btn-primary" disabled={busy}>
              {busy
                ? 'Working…'
                : mode === 'signin'
                  ? 'Sign in'
                  : 'Create account'}
            </button>
            <p className="hint">
              Email confirmation is required for new accounts. Passwords are
              hashed by Supabase Auth — never stored or shown here. When
              signed in, ArtPlugin sends an activity heartbeat about once a
              minute and looks up your approximate country (country level
              only — no precise location, and no IP address is stored) to
              power admin analytics.
            </p>
          </form>
        </div>
      )}

      {loginOn && userEmail && forceChange && (
        <div className="auth-wrap">
          <form className="auth-card" onSubmit={submitForceChange}>
            <strong>Password change required</strong>
            <p className="hint">
              An administrator asked you to set a new password at this login.
              You can change it now, or sign out and do it later — protected
              items check this again at sign-in.
            </p>
            {msg && (
              <div className="form-error" role="status">
                {msg}
              </div>
            )}
            <div className="field">
              <label htmlFor="force-new">New password</label>
              <input
                id="force-new"
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="force-new2">Confirm new password</label>
              <input
                id="force-new2"
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={newPw2}
                onChange={(e) => setNewPw2(e.target.value)}
              />
            </div>
            <button type="submit" className="btn-primary" disabled={busy}>
              {busy ? 'Updating…' : 'Update password'}
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={async () => {
                await signOut();
                setUserEmail(null);
                setForceChange(false);
              }}
            >
              Sign out instead
            </button>
          </form>
        </div>
      )}

      {loginOn && userEmail && !forceChange && (
        <div className="wrap">
          <div className="empty-panel">
            <strong>Signed in as {userEmail}</strong>
            Protected web builds below are unlocked for this account.
            <div className="suite-btns" style={{ justifyContent: 'center', marginTop: '1rem' }}>
              <button
                type="button"
                className="btn-ghost"
                onClick={async () => {
                  await signOut();
                  setUserEmail(null);
                  setMsg('Signed out.');
                }}
              >
                Sign out
              </button>
              <button
                type="button"
                className="btn-danger-ghost"
                onClick={deleteMine}
                disabled={busy}
              >
                Delete my account
              </button>
            </div>
            {msg && (
              <p role="status" className="hint" style={{ marginTop: '0.8rem' }}>
                {msg}
              </p>
            )}
          </div>
        </div>
      )}

      <div className="cards-3">
        <div className="info-card">
          <span className="meta-line">Studio</span>
          <h3>ArtPlugin Studio</h3>
          <p>
            The generative companion for images and video. See what it does
            and how scenes are composed before rendering.
          </p>
          <Link to="/studio" className="card-link">See the Studio →</Link>
        </div>
        <div className="info-card">
          <span className="meta-line">Web builds</span>
          <h3>{webApps.length} apps planned for the browser</h3>
          <p>
            Each web build appears on its app page the day it is published.
          </p>
          <Link to="/apps" className="card-link">Browse all apps →</Link>
        </div>
        <div className="info-card">
          <span className="meta-line">Desktop</span>
          <h3>Works offline, no account</h3>
          <p>
            Desktop installers need no sign-in and no connection. Your files
            stay on your machine, always.
          </p>
          <Link to="/download" className="card-link">Go to downloads →</Link>
        </div>
      </div>

      <div className="section">
        <div className="section-head">
          <span>Web builds in preparation</span>
          <span className="head-note">{webApps.length} apps</span>
        </div>
        {protectedGate ? (
          <div className="wrap">
            <div className="empty-panel">
              <strong>Sign in to see web builds</strong>
              Public login is on and web builds are a protected feature.
              Sign in above to continue.
            </div>
          </div>
        ) : (
          <div>
            {webApps.map((app) => (
              <div className="admin-row" key={app.slug}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.9rem' }}>
                  <AppIcon app={app} iconUrl={app.iconUrl} />
                  <span>
                    <span className="a-name">{app.name}</span>
                    <span className="a-cat" style={{ display: 'block' }}>
                      {app.category} · {app.status}
                    </span>
                  </span>
                </span>
                <Link to={`/apps/${app.slug}`} className="btn-ghost" style={{ padding: '0.55rem 1rem' }}>
                  View app
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>

      {!isSupabaseConfigured && (
        <div className="wrap">
          <div className="empty-panel">
            <strong>Team access</strong>
            The only sign-in in ArtPlugin belongs to the site admin and lives
            inside the{' '}
            <Link to="/admin" style={{ textDecoration: 'underline' }}>Admin Panel</Link>.
            Visitors never need an account.
          </div>
        </div>
      )}
    </div>
  );
}
